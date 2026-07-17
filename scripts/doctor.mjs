#!/usr/bin/env node
/**
 * Health check for the full Edge MCP stack.
 * Hard-fails when the Edge-registered bridge is missing or UNPATCHED —
 * that was the root cause of the morning-OK / afternoon-fail outage.
 */
import {
  resolveBridgeRoot,
  resolveBridgeRootFromNativeHostManifest,
  readBridgePackage,
  isBridgePatched,
  probeTcp,
  nodeMajor,
  launcherPath,
  tryRun,
} from './lib/bridge.mjs';
import fs from 'fs';
import { GATEWAY_IPC_PORT, CHROME_MCP_HTTP_URL } from '../config.mjs';

const checks = [];
let hardFail = false;

function add(ok, name, detail, { hard = false } = {}) {
  checks.push({ ok, name, detail });
  if (!ok && hard) hardFail = true;
  console.log(`[${ok ? 'OK  ' : 'FAIL'}] ${name}: ${detail}`);
}

add(nodeMajor() >= 20, 'node', `${process.version} (need >= 20)`, { hard: true });
add(fs.existsSync(launcherPath()), 'launcher', launcherPath(), { hard: true });

const fromManifest = resolveBridgeRootFromNativeHostManifest();
add(
  Boolean(fromManifest),
  'native_host_manifest',
  fromManifest
    ? fromManifest
    : 'com.chromemcp.nativehost.json not found / invalid — register mcp-chrome-bridge for Edge',
  { hard: true },
);

const bridgeRoot = resolveBridgeRoot();
const which = tryRun(process.platform === 'win32' ? 'where mcp-chrome-bridge' : 'which mcp-chrome-bridge');
if (!bridgeRoot) {
  const hint = which.ok
    ? 'CLI on PATH but package folder missing — reinstall mcp-chrome-bridge into the path Edge registers'
    : 'not found — npm i -g mcp-chrome-bridge && register for Edge';
  add(false, 'mcp-chrome-bridge', hint, { hard: true });
} else {
  const pkg = readBridgePackage(bridgeRoot);
  add(true, 'mcp-chrome-bridge', `${pkg.version} @ ${bridgeRoot}`);
  const patched = isBridgePatched(bridgeRoot);
  add(
    patched,
    'bridge_patched',
    patched
      ? 'yes (required until upstream merges multi-session factory)'
      : 'NO — run: npm run patch:bridge && npm run recover  (unpatched Host will fail after Cursor reconnects)',
    { hard: true },
  );
}

const httpOk = await probeTcp(12306);
add(
  httpOk,
  'native_host_:12306',
  httpOk
    ? `listening (${CHROME_MCP_HTTP_URL})`
    : 'not listening — open Edge, Connect Chrome MCP extension',
  { hard: false },
);

const ipcOk = await probeTcp(GATEWAY_IPC_PORT);
add(
  ipcOk,
  `gateway_ipc_:${GATEWAY_IPC_PORT}`,
  ipcOk ? 'listening' : 'not up yet (starts on first MCP client / probe)',
);

add(which.ok, 'bridge_cli', which.ok ? which.out.split(/\r?\n/)[0] : 'CLI not on PATH');

console.log('');
console.log('See docs/POSTMORTEM-2026-07-17.md if afternoon "Already connected" returns.');
console.log('JSON summary:', JSON.stringify({
  node: process.version,
  bridge_root: bridgeRoot,
  from_manifest: fromManifest,
  bridge_patched: bridgeRoot ? isBridgePatched(bridgeRoot) : false,
  port_12306: httpOk,
  gateway_ipc: ipcOk,
  hard_fail: hardFail,
}, null, 2));

process.exit(hardFail ? 1 : 0);
