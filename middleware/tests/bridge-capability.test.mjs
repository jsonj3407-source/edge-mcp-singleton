import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { isMultiSessionBridge } from '../scripts/lib/bridge.mjs';

function createBridgeFixture(source) {
  const root = mkdtempSync(join(tmpdir(), 'edge-mcp-bridge-'));
  mkdirSync(join(root, 'dist', 'mcp'), { recursive: true });
  writeFileSync(join(root, 'dist', 'mcp', 'mcp-server.js'), source);
  return root;
}

test('recognizes the owned per-session MCP server factory', (context) => {
  const root = createBridgeFixture('exports.createMcpServer = () => new Server();');
  context.after(() => rmSync(root, { recursive: true, force: true }));

  assert.equal(isMultiSessionBridge(root), true);
});

test('rejects a singleton or missing server build', (context) => {
  const singletonRoot = createBridgeFixture(
    'exports.createMcpServer = () => { if (exports.mcpServer) return exports.mcpServer; };',
  );
  const missingRoot = mkdtempSync(join(tmpdir(), 'edge-mcp-bridge-missing-'));
  context.after(() => rmSync(singletonRoot, { recursive: true, force: true }));
  context.after(() => rmSync(missingRoot, { recursive: true, force: true }));

  assert.equal(isMultiSessionBridge(singletonRoot), false);
  assert.equal(isMultiSessionBridge(missingRoot), false);
});
