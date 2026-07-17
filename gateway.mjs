#!/usr/bin/env node
/**
 * Singleton gateway: one HTTP MCP client to mcp-chrome-bridge Native Host (:12306).
 * Multiple stdio clients connect via TCP IPC and queue callTool requests.
 */
import net from 'net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { CHROME_MCP_HTTP_URL, GATEWAY_IPC_PORT, CALL_TOOL_TIMEOUT_MS } from './config.mjs';

let mcpClient = null;
let connectPromise = null;
let opChain = Promise.resolve();

function log(...args) {
  console.error('[edge-mcp-gateway]', ...args);
}

/** Native Host (unpatched mcp-chrome-bridge) keeps a singleton transport; a dead
 *  gateway leaves it "connected" and new initialize fails with this message. */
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

async function ensureMcpClient() {
  if (mcpClient) {
    try {
      await mcpClient.ping();
      return mcpClient;
    } catch {
      try {
        await mcpClient.close();
      } catch {
        /* ignore */
      }
      mcpClient = null;
      connectPromise = null;
    }
  }
  if (!connectPromise) {
    connectPromise = (async () => {
      const transport = new StreamableHTTPClientTransport(new URL(CHROME_MCP_HTTP_URL));
      const client = new Client({ name: 'edge-mcp-gateway', version: '1.0.0' }, { capabilities: {} });
      await client.connect(transport);
      mcpClient = client;
      log('connected', CHROME_MCP_HTTP_URL);
      return client;
    })().catch((err) => {
      connectPromise = null;
      throw err;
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
  'Native Host reports "Already connected to a transport" (stale session in mcp-chrome-bridge). ' +
  'Recover with: `npm run recover` in edge-mcp-singleton, or Disconnect/Connect the Edge extension to restart the Native Host.';

/** Run fn with a fresh-connect retry when the host holds a stale transport. */
async function withStaleRetry(fn) {
  try {
    return await fn(await ensureMcpClient());
  } catch (err) {
    if (!isStaleTransportError(err)) throw err;
    log('stale transport detected, resetting client and retrying once');
    await resetMcpClient();
    try {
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
        socket.write(`${JSON.stringify({ id: null, ok: false, error: `invalid JSON: ${e.message}` })}\n`);
        continue;
      }

      const { id, op, name, arguments: toolArgs } = req;
      try {
        let result;
        if (op === 'ping') {
          result = await handlePing();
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
