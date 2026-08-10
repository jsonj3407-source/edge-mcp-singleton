import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { gatewayRequest, isGatewayListening } from '../ipc.mjs';

const middlewareRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function reservePort() {
  const server = net.createServer();
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const { port } = server.address();
  await new Promise((resolveClose) => server.close(resolveClose));
  return port;
}

async function waitForGateway(port) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (await isGatewayListening(port)) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 30));
  }
  throw new Error(`gateway did not listen on ${port}`);
}

function rawRequest(port, line) {
  return new Promise((resolveResponse, reject) => {
    const socket = net.connect(port, '127.0.0.1');
    let response = '';
    socket.setTimeout(3000, () => socket.destroy(new Error('raw gateway request timed out')));
    socket.once('error', reject);
    socket.on('data', (chunk) => {
      response += chunk;
      const newline = response.indexOf('\n');
      if (newline === -1) return;
      socket.end();
      resolveResponse(JSON.parse(response.slice(0, newline)));
    });
    socket.write(`${line}\n`);
  });
}

test('gateway reports invalid JSON and unknown operations without contacting the bridge', async (context) => {
  const port = await reservePort();
  const child = spawn(process.execPath, [resolve(middlewareRoot, 'gateway.mjs')], {
    cwd: middlewareRoot,
    env: { ...process.env, EDGE_MCP_GATEWAY_PORT: String(port) },
    stdio: 'ignore',
    windowsHide: true,
  });
  context.after(() => child.kill());
  await waitForGateway(port);

  const invalidJson = await rawRequest(port, '{not-json');
  assert.equal(invalidJson.ok, false);
  assert.match(invalidJson.error, /^invalid JSON:/);

  const unknownOperation = await gatewayRequest(
    { id: 7, op: 'unknown' },
    { port, timeoutMs: 1000 },
  );
  assert.deepEqual(unknownOperation, { id: 7, ok: false, error: 'unknown op: unknown' });
});

test('gatewayRequest rejects when an IPC peer never responds', async (context) => {
  const server = net.createServer(() => {});
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  context.after(() => server.close());
  const { port } = server.address();

  await assert.rejects(
    gatewayRequest({ id: 9, op: 'ping' }, { port, timeoutMs: 30 }),
    /gateway IPC timeout \(30ms\)/,
  );
});
