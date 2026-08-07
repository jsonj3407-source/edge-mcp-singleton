#!/usr/bin/env node
/**
 * Recover from "Already connected" / dead gateway using the Edge-registered bridge.
 */
import { spawn, execSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  resolveBridgeRoot,
  isBridgePatched,
  probeTcp,
  repoRoot,
  killListenersOnPort,
} from './lib/bridge.mjs';
import { GATEWAY_IPC_PORT } from '../config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = repoRoot();
const node = process.execPath;

function log(...a) {
  console.log('[recover]', ...a);
}

async function waitPort(port, ms = 20000) {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await probeTcp(port)) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  log('repo', root);
  log('see docs/POSTMORTEM-2026-07-17.md');

  const bridge = resolveBridgeRoot();
  if (!bridge) {
    log('FAIL: cannot resolve mcp-chrome-bridge (check Edge Native Host manifest)');
    process.exit(1);
  }
  process.env.EDGE_MCP_BRIDGE_ROOT = bridge;
  log('bridge', bridge);

  if (!isBridgePatched(bridge)) {
    log('applying required patch');
    execSync(`"${node}" "${path.join(__dirname, 'patch-bridge.mjs')}"`, {
      stdio: 'inherit',
      env: process.env,
      cwd: root,
    });
  } else {
    log('bridge already patched');
  }

  log('stopping gateway :', GATEWAY_IPC_PORT);
  killListenersOnPort(GATEWAY_IPC_PORT);

  if (await probeTcp(12306)) {
    log('restarting Native Host :12306');
    killListenersOnPort(12306);
  }

  if (!(await waitPort(12306, 20000))) {
    log('FAIL: :12306 did not return — Edge extension Connect, then re-run recover');
    process.exit(1);
  }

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
  if (code !== 0) process.exit(code || 1);

  log('OK — reload Cursor MCP if the UI still errors');
}

main().catch((e) => {
  console.error('[recover]', e);
  process.exit(1);
});
