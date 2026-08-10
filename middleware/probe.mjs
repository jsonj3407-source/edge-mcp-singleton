#!/usr/bin/env node
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { gatewayRequest, isGatewayListening } from './ipc.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const node = process.execPath;

async function main() {
  if (!(await isGatewayListening())) {
    console.log('starting gateway...');
    const g = spawn(node, [path.join(__dirname, 'gateway.mjs')], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    g.unref();
    for (let i = 0; i < 30; i++) {
      if (await isGatewayListening()) break;
      await new Promise((r) => setTimeout(r, 200));
    }
  }

  if (!(await isGatewayListening())) {
    console.error('PROBE_FAIL: gateway IPC not ready');
    process.exit(1);
  }

  const ping = await gatewayRequest({ id: 1, op: 'ping' });
  console.log('ping:', ping.ok ? 'ok' : ping.error);

  const tabs = await gatewayRequest({
    id: 2,
    op: 'callTool',
    name: 'get_windows_and_tabs',
    arguments: {},
  });
  if (!tabs.ok) {
    console.error('PROBE_FAIL:', tabs.error);
    process.exit(1);
  }
  console.log('get_windows_and_tabs:', JSON.stringify(tabs.result).slice(0, 500));
  console.log('PROBE_OK');
}

main().catch((e) => {
  console.error('PROBE_FAIL', e.message);
  process.exit(1);
});
