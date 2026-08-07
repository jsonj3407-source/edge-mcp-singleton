import fs from 'fs';
import path from 'path';

describe('npm publication contract', () => {
  const nativePackagePath = path.resolve(__dirname, '..', '..', 'package.json');
  const buildScriptPath = path.resolve(__dirname, 'build.ts');
  const installGuidePath = path.resolve(__dirname, '..', '..', 'install.md');
  const registerDevPath = path.resolve(__dirname, 'register-dev.ts');
  const sharedPackagePath = path.resolve(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    'packages',
    'shared',
    'package.json',
  );
  const wasmPackagePath = path.resolve(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    'packages',
    'wasm-simd',
    'package.json',
  );
  const nativePackage = JSON.parse(fs.readFileSync(nativePackagePath, 'utf8')) as Record<
    string,
    any
  >;
  const sharedPackage = JSON.parse(fs.readFileSync(sharedPackagePath, 'utf8')) as Record<
    string,
    any
  >;
  const wasmPackage = JSON.parse(fs.readFileSync(wasmPackagePath, 'utf8')) as Record<string, any>;

  it('publishes only self-owned package identities', () => {
    expect(nativePackage.name).toBe('edge-mcp-bridge');
    expect(sharedPackage.name).toBe('edge-mcp-shared');
    expect(nativePackage.dependencies).not.toHaveProperty('chrome-mcp-shared');
    expect(nativePackage.dependencies['edge-mcp-shared']).not.toContain('workspace:');
    expect(wasmPackage).toEqual(
      expect.objectContaining({ name: 'edge-mcp-wasm-simd', private: true }),
    );
  });

  it('provides the canonical CLI and keeps explicit compatibility aliases', () => {
    expect(nativePackage.bin['edge-mcp-bridge']).toBe('dist/cli.js');
    expect(nativePackage.bin['edge-mcp-stdio']).toBe('dist/mcp/mcp-server-stdio.js');
    expect(nativePackage.bin['mcp-chrome-bridge']).toBe('dist/cli.js');
  });

  it('uses explicit registration instead of mutating host configuration during install', () => {
    expect(nativePackage.scripts).not.toHaveProperty('postinstall');

    for (const filePath of [buildScriptPath, installGuidePath]) {
      expect(fs.readFileSync(filePath, 'utf8')).toContain('--extension-id <extension-id>');
    }

    const registerDev = fs.readFileSync(registerDevPath, 'utf8');
    expect(registerDev).toContain('await registerUserLevelHostWithNodePath()');
    expect(registerDev).toContain('process.exitCode = 1');
  });

  it('pins public publication to the official npm registry', () => {
    expect(nativePackage.publishConfig).toEqual(
      expect.objectContaining({ access: 'public', registry: 'https://registry.npmjs.org/' }),
    );
    expect(sharedPackage.publishConfig).toEqual(
      expect.objectContaining({ access: 'public', registry: 'https://registry.npmjs.org/' }),
    );
  });
});
