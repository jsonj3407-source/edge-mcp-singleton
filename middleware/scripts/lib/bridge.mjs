/**
 * Resolve global mcp-chrome-bridge install + patch status helpers.
 */
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

export const PATCH_MARKER = 'EDGE-MCP-SINGLETON-PATCH';
export const BACKUP_SUFFIX = '.edge-mcp-singleton.bak';

const require = createRequire(import.meta.url);

export function run(cmd, opts = {}) {
  return execSync(cmd, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  }).trim();
}

export function tryRun(cmd, opts = {}) {
  try {
    return { ok: true, out: run(cmd, opts) };
  } catch (e) {
    return {
      ok: false,
      out: (e.stdout || '') + (e.stderr || e.message || String(e)),
    };
  }
}

export function npmGlobalRoot() {
  const r = tryRun('npm root -g');
  if (!r.ok) throw new Error(`npm root -g failed:\n${r.out}`);
  return r.out.split(/\r?\n/).filter(Boolean).pop();
}

function packageRootIfValid(dir) {
  if (!dir) return null;
  const pkg = path.join(dir, 'package.json');
  if (!fs.existsSync(pkg)) return null;
  try {
    const j = JSON.parse(fs.readFileSync(pkg, 'utf8'));
    if (j.name === 'mcp-chrome-bridge') return dir;
  } catch {
    return null;
  }
  return null;
}

/**
 * Source of truth: which package Edge/Chrome Native Host actually launches.
 * Prefer this over `npm root -g` (they often diverge).
 */
export function resolveBridgeRootFromNativeHostManifest() {
  const home = process.env.USERPROFILE || process.env.HOME || '';
  const local = process.env.LOCALAPPDATA || '';
  const candidates = [
    local && path.join(local, 'Microsoft', 'Edge', 'User Data', 'NativeMessagingHosts', 'com.chromemcp.nativehost.json'),
    local && path.join(local, 'Google', 'Chrome', 'User Data', 'NativeMessagingHosts', 'com.chromemcp.nativehost.json'),
    home && path.join(home, 'AppData', 'Roaming', 'Google', 'Chrome', 'NativeMessagingHosts', 'com.chromemcp.nativehost.json'),
  ].filter(Boolean);

  for (const manifest of candidates) {
    if (!fs.existsSync(manifest)) continue;
    try {
      const j = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      const hostPath = j.path;
      if (!hostPath) continue;
      // …/dist/run_host.bat → package root
      const distDir = path.dirname(hostPath);
      const root = path.basename(distDir).toLowerCase() === 'dist' ? path.dirname(distDir) : path.resolve(distDir, '..');
      const ok = packageRootIfValid(root);
      if (ok) return ok;
    } catch {
      /* ignore bad manifest */
    }
  }
  return null;
}

/** Kill process listening on TCP port (Windows: netstat/taskkill). */
export function killListenersOnPort(port) {
  if (process.platform !== 'win32') {
    try {
      execSync(`fuser -k ${port}/tcp`, { stdio: 'ignore' });
    } catch {
      /* ignore */
    }
    return;
  }
  try {
    const out = execSync('netstat -ano', { encoding: 'utf8' });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      if (!line.includes(`:${port}`) || !/LISTENING/i.test(line)) continue;
      const m = line.trim().match(/(\d+)\s*$/);
      if (m) pids.add(m[1]);
    }
    for (const pid of pids) {
      try {
        execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' });
      } catch {
        /* ignore */
      }
    }
  } catch {
    /* ignore */
  }
}

/** Follow mcp-chrome-bridge CLI shim → …/node_modules/mcp-chrome-bridge */
function resolveFromCli() {
  const cmd = process.platform === 'win32' ? 'where mcp-chrome-bridge' : 'which mcp-chrome-bridge';
  const r = tryRun(cmd);
  if (!r.ok) return null;
  const first = r.out.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
  if (!first) return null;

  const dir = path.dirname(first);
  const candidates = [
    path.join(dir, 'node_modules', 'mcp-chrome-bridge'),
    path.join(dir, '..', 'node_modules', 'mcp-chrome-bridge'),
  ];
  for (const c of candidates) {
    const ok = packageRootIfValid(path.resolve(c));
    if (ok) return ok;
  }

  // Read .cmd / shell shim for dist/cli.js path
  for (const shim of [first, `${first}.cmd`, path.join(dir, 'mcp-chrome-bridge.cmd')]) {
    if (!fs.existsSync(shim) || fs.statSync(shim).isDirectory()) continue;
    const text = fs.readFileSync(shim, 'utf8');
    const m = text.match(/["']([^"']*mcp-chrome-bridge[/\\]dist[/\\]cli\.js)["']/i)
      || text.match(/(\S*mcp-chrome-bridge[/\\]dist[/\\]cli\.js)/i);
    if (!m) continue;
    const cliJs = path.resolve(path.dirname(shim), m[1].replace(/%dp0%[/\\]?/gi, path.dirname(shim) + path.sep));
    const root = path.resolve(path.dirname(cliJs), '..', '..');
    const ok = packageRootIfValid(root);
    if (ok) return ok;
  }
  return null;
}

/** Absolute path to mcp-chrome-bridge package root Edge actually uses, or null */
export function resolveBridgeRoot() {
  if (process.env.EDGE_MCP_BRIDGE_ROOT) {
    const forced = packageRootIfValid(path.resolve(process.env.EDGE_MCP_BRIDGE_ROOT));
    if (forced) return forced;
  }

  // Prefer Native Host registration — this is what caused the afternoon outage miss
  const fromManifest = resolveBridgeRootFromNativeHostManifest();
  if (fromManifest) return fromManifest;

  const fromCli = resolveFromCli();
  if (fromCli) return fromCli;

  const home = process.env.USERPROFILE || process.env.HOME;
  for (const dir of [
    home && path.join(home, 'tools', 'mcp-chrome-bridge', 'node_modules', 'mcp-chrome-bridge'),
  ]) {
    if (!dir) continue;
    const candidate = packageRootIfValid(path.resolve(dir));
    if (candidate) return candidate;
  }

  const roots = [];
  try {
    roots.push(npmGlobalRoot());
  } catch {
    /* ignore */
  }
  // Common Windows global prefixes
  for (const p of [
    process.env.APPDATA && path.join(process.env.APPDATA, 'npm', 'node_modules'),
    'D:\\Node\\node_global\\node_modules',
    'C:\\Program Files\\nodejs\\node_modules',
  ]) {
    if (p) roots.push(p);
  }

  for (const root of roots) {
    const candidate = packageRootIfValid(path.join(root, 'mcp-chrome-bridge'));
    if (candidate) return candidate;
  }

  try {
    const pkgJson = require.resolve('mcp-chrome-bridge/package.json', {
      paths: [...roots, process.cwd()],
    });
    return path.dirname(pkgJson);
  } catch {
    return null;
  }
}

export function readBridgePackage(bridgeRoot) {
  const pkgPath = path.join(bridgeRoot, 'package.json');
  return JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
}

export function mcpServerJsPath(bridgeRoot) {
  return path.join(bridgeRoot, 'dist', 'mcp', 'mcp-server.js');
}

export function isBridgePatched(bridgeRoot) {
  const p = mcpServerJsPath(bridgeRoot);
  if (!fs.existsSync(p)) return false;
  return fs.readFileSync(p, 'utf8').includes(PATCH_MARKER);
}

export function loadSupportedVersions() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const manifest = path.join(here, '..', '..', 'patches', 'SUPPORTED_VERSIONS.json');
  return JSON.parse(fs.readFileSync(manifest, 'utf8'));
}

export function repoRoot() {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
}

export function launcherPath() {
  return path.join(repoRoot(), 'launcher.mjs');
}

export async function probeTcp(port, host = '127.0.0.1', timeoutMs = 800) {
  const net = await import('net');
  return new Promise((resolve) => {
    const socket = net.connect(port, host);
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, timeoutMs);
    socket.once('connect', () => {
      clearTimeout(timer);
      socket.end();
      resolve(true);
    });
    socket.once('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

export function nodeMajor(version = process.version) {
  const m = String(version).match(/v?(\d+)/);
  return m ? Number(m[1]) : 0;
}
