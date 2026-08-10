#!/usr/bin/env node
/**
 * Singleton gateway: one HTTP MCP client to Edge MCP Bridge Native Host (:12306).
 * Multiple stdio clients connect via TCP IPC and queue callTool requests.
 *
 * Resilience: Cursor reconnects MCP often. If the Host still holds a stale singleton
 * transport after our client dies, we restart the :12306 listener (Edge relaunches
 * Native Host) and reconnect — see docs/POSTMORTEM-2026-07-17.md.
 */
import net from 'net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { CHROME_MCP_HTTP_URL, GATEWAY_IPC_PORT, CALL_TOOL_TIMEOUT_MS } from './config.mjs';
import { killListenersOnPort, probeTcp } from './scripts/lib/bridge.mjs';

let mcpClient = null;
let connectPromise = null;
let opChain = Promise.resolve();
let hostRecoverInFlight = null;

function log(...args) {
  console.error('[edge-mcp-gateway]', ...args);
}

function isStaleTransportError(err) {
  return /already connected/i.test(err?.message ?? String(err));
}

async function resetMcpClient() {
  const old = mcpClient;
  mcpClient = null;
  connectPromise = null;
  if (old) {
    try {
      await old.close();
    } catch {
      /* ignore */
    }
  }
}

async function waitForPort(port, maxMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    if (await probeTcp(port, '127.0.0.1', 500)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

/** Edge extension watches Native Host; killing :12306 clears stale singleton transport. */
async function restartNativeHost() {
  if (!hostRecoverInFlight) {
    hostRecoverInFlight = (async () => {
      log('restarting Native Host on :12306 to clear stale transport');
      killListenersOnPort(12306);
      const up = await waitForPort(12306, 20000);
      if (!up) {
        throw new Error(
          'Native Host :12306 did not come back after restart. Open Edge → Chrome MCP extension → Connect, then retry.',
        );
      }
      log('Native Host :12306 is back');
    })().finally(() => {
      hostRecoverInFlight = null;
    });
  }
  return hostRecoverInFlight;
}

async function connectOnce() {
  const transport = new StreamableHTTPClientTransport(new URL(CHROME_MCP_HTTP_URL));
  const client = new Client({ name: 'edge-mcp-gateway', version: '1.0.0' }, { capabilities: {} });
  await client.connect(transport);
  mcpClient = client;
  log('connected', CHROME_MCP_HTTP_URL);
  return client;
}

async function ensureMcpClient() {
  if (mcpClient) {
    try {
      await mcpClient.ping();
      return mcpClient;
    } catch {
      await resetMcpClient();
    }
  }
  if (!connectPromise) {
    connectPromise = (async () => {
      try {
        return await connectOnce();
      } catch (err) {
        if (!isStaleTransportError(err)) throw err;
        log('connect hit stale transport; recovering Native Host');
        await resetMcpClient();
        await restartNativeHost();
        return await connectOnce();
      }
    })()
      .catch((err) => {
        connectPromise = null;
        throw err;
      })
      .then((client) => {
        connectPromise = null;
        return client;
      });
  }
  return connectPromise;
}

function enqueue(fn) {
  const next = opChain.then(fn);
  opChain = next.catch(() => {});
  return next;
}

const STALE_TRANSPORT_HELP =
  'Native Host still reports "Already connected" after auto-restart. ' +
  'Run `npm run recover` in middleware, confirm `doctor` shows bridge_multi_session=yes for the Edge-registered package, ' +
  'then Disconnect/Connect the Edge extension.';

async function withStaleRetry(fn) {
  try {
    return await fn(await ensureMcpClient());
  } catch (err) {
    if (!isStaleTransportError(err)) throw err;
    log('stale transport during call; reset + Native Host restart + retry');
    await resetMcpClient();
    try {
      await restartNativeHost();
      return await fn(await ensureMcpClient());
    } catch (err2) {
      if (isStaleTransportError(err2)) {
        await resetMcpClient();
        throw new Error(STALE_TRANSPORT_HELP);
      }
      throw err2;
    }
  }
}

async function handleCallTool(name, args) {
  return enqueue(() =>
    withStaleRetry((client) =>
      client.callTool({ name, arguments: args ?? {} }, undefined, {
        timeout: CALL_TOOL_TIMEOUT_MS,
      }),
    ),
  );
}

async function handlePing() {
  return enqueue(() => withStaleRetry((client) => client.ping()));
}

async function handleListTools() {
  return enqueue(() => withStaleRetry((client) => client.listTools()));
}

async function handleListResources() {
  return enqueue(() => withStaleRetry((client) => client.listResources()));
}

async function handleListPrompts() {
  return enqueue(() => withStaleRetry((client) => client.listPrompts()));
}

function handleConnection(socket) {
  let buffer = '';
  socket.on('data', async (chunk) => {
    buffer += chunk.toString();
    let newline;
    while ((newline = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (!line) continue;

      let req;
      try {
        req = JSON.parse(line);
      } catch (e) {
        socket.write(
          `${JSON.stringify({ id: null, ok: false, error: `invalid JSON: ${e.message}` })}\n`,
        );
        continue;
      }

      const { id, op, name, arguments: toolArgs } = req;
      try {
        let result;
        if (op === 'ping') {
          result = await handlePing();
        } else if (op === 'listTools') {
          result = await handleListTools();
        } else if (op === 'listResources') {
          result = await handleListResources();
        } else if (op === 'listPrompts') {
          result = await handleListPrompts();
        } else if (op === 'callTool') {
          if (!name) throw new Error('callTool missing name');
          result = await handleCallTool(name, toolArgs);
        } else {
          throw new Error(`unknown op: ${op}`);
        }
        socket.write(`${JSON.stringify({ id, ok: true, result })}\n`);
      } catch (e) {
        socket.write(`${JSON.stringify({ id, ok: false, error: e?.message ?? String(e) })}\n`);
      }
    }
  });
}

const server = net.createServer(handleConnection);

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    log('IPC port in use, assuming another gateway instance:', GATEWAY_IPC_PORT);
    process.exit(0);
  }
  log('fatal:', err);
  process.exit(1);
});

server.listen(GATEWAY_IPC_PORT, '127.0.0.1', () => {
  log('IPC listening', `127.0.0.1:${GATEWAY_IPC_PORT}`);
});

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (mcpClient) await mcpClient.close().catch(() => {});
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('beforeExit', () => {
  if (!shuttingDown && mcpClient) {
    shuttingDown = true;
    mcpClient.close().catch(() => {});
  }
});
