import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import {
  isMultiSessionBridge,
  resolveBridgeRootFromNativeHostManifest,
} from '../scripts/lib/bridge.mjs';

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

test('discovers the owned Edge Native Host manifest written under APPDATA', (context) => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'edge-mcp-manifest-'));
  const appData = join(fakeHome, 'AppData', 'Roaming');
  const localAppData = join(fakeHome, 'AppData', 'Local');
  const bridgeRoot = join(fakeHome, 'global', 'node_modules', 'edge-mcp-bridge');
  const manifestDirectory = join(
    appData,
    'Microsoft',
    'Edge',
    'NativeMessagingHosts',
  );
  const originalEnvironment = {
    APPDATA: process.env.APPDATA,
    HOME: process.env.HOME,
    LOCALAPPDATA: process.env.LOCALAPPDATA,
    USERPROFILE: process.env.USERPROFILE,
  };
  mkdirSync(join(bridgeRoot, 'dist'), { recursive: true });
  mkdirSync(manifestDirectory, { recursive: true });
  writeFileSync(
    join(bridgeRoot, 'package.json'),
    JSON.stringify({ name: 'edge-mcp-bridge', version: '1.0.29' }),
  );
  writeFileSync(
    join(manifestDirectory, 'com.edgemcp.nativehost.json'),
    JSON.stringify({ path: join(bridgeRoot, 'dist', 'run_host.bat') }),
  );
  Object.assign(process.env, {
    APPDATA: appData,
    HOME: fakeHome,
    LOCALAPPDATA: localAppData,
    USERPROFILE: fakeHome,
  });
  context.after(() => {
    for (const [name, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    rmSync(fakeHome, { recursive: true, force: true });
  });

  assert.equal(resolveBridgeRootFromNativeHostManifest(), bridgeRoot);
});
