#!/usr/bin/env node
/**
 * Apply optional multi-session factory patch to global mcp-chrome-bridge dist.
 * Based on hangwin/mcp-chrome#301 / #346 (MIT). Does not fork upstream.
 *
 * Usage:
 *   node scripts/patch-bridge.mjs
 *   node scripts/patch-bridge.mjs --dry-run
 *   node scripts/patch-bridge.mjs --force   # skip version allowlist (dangerous)
 */
import fs from 'fs';
import path from 'path';
import {
  resolveBridgeRoot,
  readBridgePackage,
  mcpServerJsPath,
  isBridgePatched,
  loadSupportedVersions,
  PATCH_MARKER,
  BACKUP_SUFFIX,
} from './lib/bridge.mjs';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const force = args.has('--force');

const ORIGINAL_FACTORY = `exports.mcpServer = null;
const getMcpServer = () => {
    if (exports.mcpServer) {
        return exports.mcpServer;
    }
    exports.mcpServer = new index_js_1.Server({
        name: 'ChromeMcpServer',
        version: '1.0.0',
    }, {
        capabilities: {
            tools: {},
        },
    });
    (0, register_tools_1.setupTools)(exports.mcpServer);
    return exports.mcpServer;
};
exports.getMcpServer = getMcpServer;`;

const PATCHED_FACTORY = `exports.mcpServer = null;
/* ${PATCH_MARKER}: per-session factory — hangwin/mcp-chrome#345 / #346 (MIT derivative, local only) */
const getMcpServer = () => {
    const server = new index_js_1.Server({
        name: 'ChromeMcpServer',
        version: '1.0.0',
    }, {
        capabilities: {
            tools: {},
        },
    });
    (0, register_tools_1.setupTools)(server);
    return server;
};
exports.getMcpServer = getMcpServer;
exports.createMcpServer = getMcpServer;`;

function transform(source) {
  if (source.includes(PATCH_MARKER)) {
    return { ok: true, already: true, out: source };
  }
  if (!source.includes('exports.mcpServer = null') || !source.includes('const getMcpServer = () =>')) {
    return { ok: false, error: 'unexpected mcp-server.js shape — refusing to patch' };
  }
  if (source.includes(ORIGINAL_FACTORY)) {
    return { ok: true, already: false, out: source.replace(ORIGINAL_FACTORY, PATCHED_FACTORY) };
  }
  // Fallback: softer regex for minor whitespace drift within supported versions
  const re =
    /exports\.mcpServer = null;\s*const getMcpServer = \(\) => \{\s*if \(exports\.mcpServer\) \{\s*return exports\.mcpServer;\s*\}\s*exports\.mcpServer = new index_js_1\.Server\(\{[\s\S]*?\}\);\s*\(0, register_tools_1\.setupTools\)\(exports\.mcpServer\);\s*return exports\.mcpServer;\s*\};\s*exports\.getMcpServer = getMcpServer;/;
  if (!re.test(source)) {
    return { ok: false, error: 'could not match singleton getMcpServer block' };
  }
  return { ok: true, already: false, out: source.replace(re, PATCHED_FACTORY) };
}

const bridgeRoot = resolveBridgeRoot();
if (!bridgeRoot) {
  console.error('[patch-bridge] mcp-chrome-bridge not found. Install: npm i -g mcp-chrome-bridge');
  process.exit(1);
}

const pkg = readBridgePackage(bridgeRoot);
const supported = loadSupportedVersions();
console.log(`[patch-bridge] found ${pkg.name}@${pkg.version}`);
console.log(`[patch-bridge] root ${bridgeRoot}`);

if (!supported.supported.includes(pkg.version) && !force) {
  console.error(
    `[patch-bridge] version ${pkg.version} not in allowlist ${JSON.stringify(supported.supported)}. Use --force to override, or rely on sidecar.`,
  );
  process.exit(2);
}

const target = mcpServerJsPath(bridgeRoot);
if (!fs.existsSync(target)) {
  console.error(`[patch-bridge] missing ${target}`);
  process.exit(1);
}

if (isBridgePatched(bridgeRoot)) {
  console.log('[patch-bridge] already patched — nothing to do');
  process.exit(0);
}

const src = fs.readFileSync(target, 'utf8');
const result = transform(src);
if (!result.ok) {
  console.error(`[patch-bridge] ${result.error}`);
  process.exit(1);
}

const backup = target + BACKUP_SUFFIX;
if (dryRun) {
  console.log('[patch-bridge] dry-run OK — would backup to', backup);
  console.log('[patch-bridge] patched bytes delta', result.out.length - src.length);
  process.exit(0);
}

if (!fs.existsSync(backup)) {
  fs.copyFileSync(target, backup);
  console.log('[patch-bridge] backup', backup);
}

fs.writeFileSync(target, result.out, 'utf8');
console.log('[patch-bridge] applied to', target);
console.log('[patch-bridge] restart Edge extension / Native Host, then re-test multi-client HTTP');
console.log('[patch-bridge] sidecar (launcher.mjs) remains the recommended Cursor/Codex entry');
console.log('[patch-bridge] undo: npm run unpatch:bridge');
