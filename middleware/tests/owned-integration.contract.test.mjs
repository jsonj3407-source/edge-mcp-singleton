import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const middlewareRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = resolve(middlewareRoot, '..');

function readFromMiddleware(relativePath) {
  return readFileSync(resolve(middlewareRoot, relativePath), 'utf8');
}

test('middleware package has no runtime dependency on upstream bridge packages', () => {
  const packageJson = JSON.parse(readFromMiddleware('package.json'));

  assert.equal(packageJson.dependencies?.['mcp-chrome-bridge'], undefined);
  assert.equal(packageJson.dependencies?.['chrome-mcp-shared'], undefined);
  assert.equal(packageJson.scripts?.['verify:bridge'], 'node scripts/verify-bridge.mjs');
  assert.equal(packageJson.scripts?.['patch:bridge'], undefined);
  assert.equal(packageJson.scripts?.['unpatch:bridge'], undefined);
});

test('stdio shim discovers tools dynamically through the owned gateway', () => {
  const source = readFromMiddleware('stdio-shim.mjs');

  assert.doesNotMatch(source, /chrome-mcp-shared|mcp-chrome-bridge/);
  assert.match(source, /requestViaGateway\(['"]listTools['"]\)/);
});

test('installers install and register the owned bridge release', () => {
  for (const installer of ['scripts/install.ps1', 'scripts/install.sh']) {
    const source = readFromMiddleware(installer);
    assert.match(source, /edge-mcp-bridge@1\.0\.29/);
    assert.match(source, /edge-mcp-bridge register/);
    assert.doesNotMatch(source, /mcp-chrome-bridge|hangwin\/mcp-chrome/);
  }
});

test('bridge verification never rewrites an installed package', () => {
  const source = readFromMiddleware('scripts/verify-bridge.mjs');

  assert.match(source, /isMultiSessionBridge/);
  assert.doesNotMatch(source, /writeFileSync|copyFileSync|unlinkSync/);
});

test('bridge discovery resolves only the owned package and command', () => {
  const source = readFromMiddleware('scripts/lib/bridge.mjs');

  assert.match(source, /edge-mcp-bridge/);
  assert.doesNotMatch(source, /mcp-chrome-bridge|chrome-mcp-shared|com\.chromemcp/);
});

test('active middleware messages use only the Edge MCP product name', () => {
  for (const path of ['gateway.mjs', 'scripts/doctor.mjs']) {
    const source = readFromMiddleware(path);
    assert.doesNotMatch(source, /chrome[ -]mcp|mcp-chrome/i);
    assert.match(source, /Edge MCP/);
  }
});

test('root workspace includes the middleware package', () => {
  const workspace = readFileSync(resolve(repositoryRoot, 'pnpm-workspace.yaml'), 'utf8');
  const rootPackage = JSON.parse(readFileSync(resolve(repositoryRoot, 'package.json'), 'utf8'));

  assert.match(workspace, /- ['"]middleware['"]/);
  assert.equal(rootPackage.scripts?.['test:middleware'], 'pnpm --filter edge-mcp-singleton test');
});
