#!/usr/bin/env node
/**
 * Health check for the full Edge MCP stack.
 * Hard-fails when the Edge-registered owned bridge is missing or lacks
 * the built-in multi-session factory.
 */
import {
  resolveBridgeRoot,
  resolveBridgeRootFromNativeHostManifest,
  readBridgePackage,
  isMultiSessionBridge,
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
    : 'com.chromemcp.nativehost.json not found / invalid — register edge-mcp-bridge for Edge',
  { hard: true },
);

const bridgeRoot = resolveBridgeRoot();
const which = tryRun(
  process.platform === 'win32' ? 'where edge-mcp-bridge' : 'which edge-mcp-bridge',
);
if (!bridgeRoot) {
  const hint = which.ok
    ? 'CLI on PATH but package folder missing — reinstall edge-mcp-bridge into the path Edge registers'
    : 'not found — npm i -g edge-mcp-bridge@1.0.29 && register for Edge';
  add(false, 'edge-mcp-bridge', hint, { hard: true });
} else {
  const pkg = readBridgePackage(bridgeRoot);
  add(true, 'edge-mcp-bridge', `${pkg.version} @ ${bridgeRoot}`);
  const multiSession = isMultiSessionBridge(bridgeRoot);
  add(
    multiSession,
    'bridge_multi_session',
    multiSession
      ? 'yes (built into the owned package)'
      : 'NO — reinstall edge-mcp-bridge@1.0.29; middleware never rewrites installed packages',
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
console.log('See docs/POSTMORTEM-2026-07-17.md if an "Already connected" error returns.');
console.log(
  'JSON summary:',
  JSON.stringify(
    {
      node: process.version,
      bridge_root: bridgeRoot,
      from_manifest: fromManifest,
      bridge_multi_session: bridgeRoot ? isMultiSessionBridge(bridgeRoot) : false,
      port_12306: httpOk,
      gateway_ipc: ipcOk,
      hard_fail: hardFail,
    },
    null,
    2,
  ),
);

process.exit(hardFail ? 1 : 0);
