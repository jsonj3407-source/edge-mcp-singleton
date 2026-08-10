#!/usr/bin/env node
/**
 * MCP entry for ~/.cursor/mcp.json: ensure singleton gateway, then serve stdio in-process.
 */
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { isGatewayListening } from './ipc.mjs';
import { startStdioServer } from './stdio-shim.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const node = process.execPath;
const gatewayScript = path.join(__dirname, 'gateway.mjs');

async function waitForGateway(maxMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    if (await isGatewayListening()) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

async function ensureGateway() {
  if (await isGatewayListening()) return;

  const child = spawn(node, [gatewayScript], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  });
  child.unref();

  const ok = await waitForGateway();
  if (!ok) {
    console.error(
      '[edge-mcp-singleton] gateway start timeout — is Edge MCP Bridge Native Host listening on :12306?',
    );
    process.exit(1);
  }
}

await ensureGateway();
await startStdioServer();
