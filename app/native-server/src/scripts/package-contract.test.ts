import fs from 'fs';
import path from 'path';

describe('npm publication contract', () => {
  const nativePackagePath = path.resolve(__dirname, '..', '..', 'package.json');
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
  const nativePackage = JSON.parse(fs.readFileSync(nativePackagePath, 'utf8')) as Record<
    string,
    any
  >;
  const sharedPackage = JSON.parse(fs.readFileSync(sharedPackagePath, 'utf8')) as Record<
    string,
    any
  >;

  it('publishes only self-owned package identities', () => {
    expect(nativePackage.name).toBe('edge-mcp-bridge');
    expect(sharedPackage.name).toBe('edge-mcp-shared');
    expect(nativePackage.dependencies).not.toHaveProperty('chrome-mcp-shared');
    expect(nativePackage.dependencies['edge-mcp-shared']).not.toContain('workspace:');
  });

  it('provides the canonical CLI and keeps explicit compatibility aliases', () => {
    expect(nativePackage.bin['edge-mcp-bridge']).toBe('./dist/cli.js');
    expect(nativePackage.bin['edge-mcp-stdio']).toBe('./dist/mcp/mcp-server-stdio.js');
    expect(nativePackage.bin['mcp-chrome-bridge']).toBe('./dist/cli.js');
  });

  it('uses explicit registration instead of mutating host configuration during install', () => {
    expect(nativePackage.scripts).not.toHaveProperty('postinstall');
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
