#!/usr/bin/env node
/**
 * Recover from "Already connected to a transport" / dead gateway.
 * - Ensure live mcp-chrome-bridge is patched (factory)
 * - Kill stale edge-mcp gateway on :12308
 * - Restart Native Host listener on :12306 when possible
 * - Start gateway and probe ping
 */
import { spawn, execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  resolveBridgeRoot,
  isBridgePatched,
  probeTcp,
  repoRoot,
} from './lib/bridge.mjs';
import { GATEWAY_IPC_PORT } from '../config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = repoRoot();
const node = process.execPath;

function log(...a) {
  console.log('[recover]', ...a);
}

function killListenersOnPort(port) {
  if (process.platform !== 'win32') {
    try {
      execSync(`fuser -k ${port}/tcp`, { stdio: 'ignore' });
    } catch {
      /* ignore */
    }
    return;
  }
  try {
    const out = execSync('netstat -ano', { encoding: 'utf8' });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      if (!line.includes(`:${port}`) || !line.includes('LISTENING')) continue;
      const m = line.trim().match(/(\d+)\s*$/);
      if (m) pids.add(m[1]);
    }
    for (const pid of pids) {
      log(`kill pid ${pid} on :${port}`);
      try {
        execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
      } catch {
        /* ignore */
      }
    }
  } catch (e) {
    log('port scan failed:', e.message);
  }
}

async function waitPort(port, ms = 15000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await probeTcp(port)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  log('repo', root);

  let bridge = resolveBridgeRoot();
  // Prefer the known Windows tools install used by Edge Native Host registration
  const toolsBridge = path.join(
    process.env.USERPROFILE || '',
    'tools',
    'mcp-chrome-bridge',
    'node_modules',
    'mcp-chrome-bridge',
  );
  if (!bridge && toolsBridge) {
    process.env.EDGE_MCP_BRIDGE_ROOT = toolsBridge;
    bridge = resolveBridgeRoot();
  }
  if (bridge && !process.env.EDGE_MCP_BRIDGE_ROOT) {
    process.env.EDGE_MCP_BRIDGE_ROOT = bridge;
  }

  if (!bridge) {
    log('WARN: mcp-chrome-bridge package not found — install or set EDGE_MCP_BRIDGE_ROOT');
  } else if (!isBridgePatched(bridge)) {
    log('applying patch to', bridge);
    execSync(`"${node}" "${path.join(__dirname, 'patch-bridge.mjs')}"`, {
      stdio: 'inherit',
      env: { ...process.env, EDGE_MCP_BRIDGE_ROOT: bridge },
      cwd: root,
    });
  } else {
    log('bridge already patched:', bridge);
  }

  log('stopping gateway on', GATEWAY_IPC_PORT);
  killListenersOnPort(GATEWAY_IPC_PORT);

  const had12306 = await probeTcp(12306);
  if (had12306) {
    log('restarting Native Host on :12306 (Edge should relaunch it)');
    killListenersOnPort(12306);
  }

  const hostUp = await waitPort(12306, 20000);
  if (!hostUp) {
    log('FAIL: :12306 did not come back.');
    log('Open Edge → Chrome MCP extension → Disconnect then Connect, then re-run: npm run recover');
    process.exit(1);
  }
  log(':12306 is up');

  log('starting gateway');
  const g = spawn(node, [path.join(root, 'gateway.mjs')], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    cwd: root,
  });
  g.unref();

  if (!(await waitPort(GATEWAY_IPC_PORT, 10000))) {
    log('FAIL: gateway IPC did not start');
    process.exit(1);
  }

  const probe = spawn(node, [path.join(root, 'probe.mjs')], { stdio: 'inherit', cwd: root });
  const code = await new Promise((resolve) => probe.on('exit', resolve));
  if (code !== 0) {
    log('probe failed — try Edge extension Disconnect/Connect, then npm run recover again');
    process.exit(code || 1);
  }

  log('OK — restart Cursor MCP / reload window if the UI still shows errors');
}

main().catch((e) => {
  console.error('[recover]', e);
  process.exit(1);
});
