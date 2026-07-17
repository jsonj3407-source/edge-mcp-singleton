#!/usr/bin/env node
/**
 * Health check for the full Edge MCP stack.
 * Exit 0 when sidecar path is usable enough to configure; non-zero when critical pieces missing.
 */
import {
  resolveBridgeRoot,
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
  const mark = ok ? 'OK  ' : 'FAIL';
  console.log(`[${mark}] ${name}: ${detail}`);
}

add(nodeMajor() >= 20, 'node', `${process.version} (need >= 20)`, { hard: true });
add(fs.existsSync(launcherPath()), 'launcher', launcherPath(), { hard: true });

const bridgeRoot = resolveBridgeRoot();
const which = tryRun(process.platform === 'win32' ? 'where mcp-chrome-bridge' : 'which mcp-chrome-bridge');
if (!bridgeRoot) {
  const hint = which.ok
    ? 'CLI on PATH but package folder missing — reinstall: npm i -g mcp-chrome-bridge@1.0.31'
    : 'not found — run: npm i -g mcp-chrome-bridge';
  add(false, 'mcp-chrome-bridge', hint, { hard: true });
} else {
  const pkg = readBridgePackage(bridgeRoot);
  add(true, 'mcp-chrome-bridge', `${pkg.version} @ ${bridgeRoot}`);
  add(isBridgePatched(bridgeRoot), 'bridge_patched', isBridgePatched(bridgeRoot)
    ? 'yes (optional multi-session factory applied)'
    : 'no (sidecar default is fine; optional: npm run patch:bridge)');
}

const httpOk = await probeTcp(12306);
add(
  httpOk,
  'native_host_:12306',
  httpOk
    ? `listening (${CHROME_MCP_HTTP_URL})`
    : 'not listening — open Edge, install Chrome MCP extension, click Connect',
  { hard: false },
);

const ipcOk = await probeTcp(GATEWAY_IPC_PORT);
add(
  ipcOk,
  `gateway_ipc_:${GATEWAY_IPC_PORT}`,
  ipcOk ? 'listening (sidecar gateway up)' : 'not up yet (starts on first MCP client / probe)',
);

add(which.ok, 'bridge_cli', which.ok ? which.out.split(/\r?\n/)[0] : 'mcp-chrome-bridge CLI not on PATH');

console.log('');
console.log('Manual step (required): install the Chrome MCP browser extension for Edge/Chrome from upstream:');
console.log('  https://github.com/hangwin/mcp-chrome  (releases / extension docs)');
console.log('Then connect the extension so Native Host serves http://127.0.0.1:12306/mcp');
console.log('');
console.log('Verify sidecar:  npm run probe');
console.log('JSON summary:', JSON.stringify({
  node: process.version,
  bridge_root: bridgeRoot,
  bridge_patched: bridgeRoot ? isBridgePatched(bridgeRoot) : false,
  port_12306: httpOk,
  gateway_ipc: ipcOk,
  hard_fail: hardFail,
}, null, 2));

process.exit(hardFail ? 1 : 0);
