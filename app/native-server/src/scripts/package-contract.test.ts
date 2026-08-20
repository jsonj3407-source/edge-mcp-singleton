import fs from 'fs';
import path from 'path';

describe('npm publication contract', () => {
  const nativePackagePath = path.resolve(__dirname, '..', '..', 'package.json');
  const buildScriptPath = path.resolve(__dirname, 'build.ts');
  const recordNodePathScript = path.resolve(__dirname, 'record-node-path.ts');
  const stdioServerPath = path.resolve(__dirname, '..', 'mcp', 'mcp-server-stdio.ts');
  const installGuidePath = path.resolve(__dirname, '..', '..', 'install.md');
  const registerDevPath = path.resolve(__dirname, 'register-dev.ts');
  const workspacePackagePath = path.resolve(__dirname, '..', '..', '..', '..', 'package.json');
  const workspaceLockPath = path.resolve(__dirname, '..', '..', '..', '..', 'pnpm-lock.yaml');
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
    expect(sharedPackage.private).toBe(true);
    expect(nativePackage.dependencies).not.toHaveProperty('chrome-mcp-shared');
    expect(nativePackage.dependencies).not.toHaveProperty('edge-mcp-shared');
    expect(nativePackage.dependencies).not.toHaveProperty('edge-mcp-wasm-simd');
    expect(nativePackage.devDependencies['edge-mcp-shared']).toBe('workspace:*');
    expect(nativePackage).not.toHaveProperty('bundleDependencies');
    const buildScript = fs.readFileSync(buildScriptPath, 'utf8');
    expect(buildScript).toContain("'vendor',");
    expect(buildScript).toContain("'edge-mcp-shared',");
    expect(buildScript).toContain('fs.copyFileSync(sharedBundleSource, sharedBundleDestination)');
  });

  it('publishes only canonical Edge MCP CLI commands', () => {
    expect(nativePackage.bin['edge-mcp-bridge']).toBe('dist/cli.js');
    expect(nativePackage.bin['edge-mcp-stdio']).toBe('dist/mcp/mcp-server-stdio.js');
    expect(Object.keys(nativePackage.bin).sort()).toEqual(['edge-mcp-bridge', 'edge-mcp-stdio']);
  });

  it('bootstraps Native Host registration before opening MCP stdio', () => {
    const stdioServer = fs.readFileSync(stdioServerPath, 'utf8');
    expect(stdioServer).toContain(
      "import { ensureNativeHostRegistration } from './stdio-bootstrap'",
    );
    expect(stdioServer.indexOf('await ensureNativeHostRegistration()')).toBeLessThan(
      stdioServer.indexOf('new StdioServerTransport()'),
    );
  });

  it('uses only owned runtime identifiers', () => {
    const runtimeFiles = [
      path.resolve(__dirname, '..', 'file-handler.ts'),
      path.resolve(__dirname, '..', 'constant', 'index.ts'),
      path.resolve(__dirname, '..', 'server', 'index.ts'),
    ];

    for (const filePath of runtimeFiles) {
      expect(fs.readFileSync(filePath, 'utf8')).not.toMatch(/chrome[ -]mcp|mcp-chrome/i);
    }
  });

  it('limits postinstall to recording the lifecycle Node executable', () => {
    expect(nativePackage.scripts.postinstall).toBe('node dist/scripts/record-node-path.js');

    const installScript = fs.readFileSync(recordNodePathScript, 'utf8');
    expect(installScript).toContain('writeNodePathForInstall');
    expect(installScript).not.toContain('tryRegisterUserLevelHost');
    expect(installScript).not.toContain('registerWithElevatedPermissions');
    expect(installScript).not.toContain('reg add');

    for (const filePath of [buildScriptPath, installGuidePath]) {
      expect(fs.readFileSync(filePath, 'utf8')).toContain('--extension-id <extension-id>');
    }

    const registerDev = fs.readFileSync(registerDevPath, 'utf8');
    expect(registerDev).toContain('await registerUserLevelHostWithNodePath()');
    expect(registerDev).toContain('process.exitCode = 1');
  });

  it('publishes only the bridge through the official npm registry', () => {
    expect(nativePackage.publishConfig).toEqual(
      expect.objectContaining({ access: 'public', registry: 'https://registry.npmjs.org/' }),
    );
    expect(sharedPackage).not.toHaveProperty('publishConfig');
  });

  it('keeps production dependencies above audited vulnerable versions', () => {
    expect(nativePackage.dependencies.uuid).toBe('^11.1.1');

    const workspaceLock = fs.readFileSync(workspaceLockPath, 'utf8');
    const vulnerableSnapshots = [
      '/ajv@8.17.1:',
      '/body-parser@2.2.1:',
      '/fast-uri@3.1.0:',
      '/form-data@4.0.5:',
      '/linkify-it@5.0.0:',
      '/path-to-regexp@8.3.0:',
      '/postcss@8.5.6:',
      '/qs@6.14.0:',
      '/uuid@11.1.0:',
    ];

    for (const snapshot of vulnerableSnapshots) {
      expect(workspaceLock).not.toContain(snapshot);
    }

    const workspacePackage = JSON.parse(fs.readFileSync(workspacePackagePath, 'utf8')) as Record<
      string,
      any
    >;
    expect(workspacePackage.packageManager).toBe('pnpm@8.15.9');
  });
});
