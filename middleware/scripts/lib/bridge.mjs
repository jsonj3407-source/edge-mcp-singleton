/** Resolve the owned global Edge MCP Bridge installation and runtime status. */
import { execFileSync, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

export const BRIDGE_PACKAGE_NAME = 'edge-mcp-bridge';
export const BRIDGE_COMMAND_NAME = 'edge-mcp-bridge';
export const OWNED_BRIDGE_VERSION = '1.0.29';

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
  } catch (error) {
    return {
      ok: false,
      out: `${error.stdout || ''}${error.stderr || error.message || String(error)}`,
    };
  }
}

export function npmGlobalRoot() {
  const result = tryRun('npm root -g');
  if (!result.ok) throw new Error(`npm root -g failed:\n${result.out}`);
  return result.out.split(/\r?\n/).filter(Boolean).pop();
}

function packageRootIfValid(directory) {
  if (!directory) return null;
  const packageJsonPath = path.join(directory, 'package.json');
  if (!fs.existsSync(packageJsonPath)) return null;
  try {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    return packageJson.name === BRIDGE_PACKAGE_NAME ? directory : null;
  } catch {
    return null;
  }
}

function nativeHostManifestCandidates() {
  const home = process.env.USERPROFILE || process.env.HOME || '';
  const appData = process.env.APPDATA || (home && path.join(home, 'AppData', 'Roaming'));
  const local = process.env.LOCALAPPDATA || '';
  const ownedManifest = 'com.edgemcp.nativehost.json';
  const legacyManifest = 'com.chromemcp.nativehost.json';

  if (process.platform === 'win32') {
    return [
      appData && path.join(appData, 'Microsoft', 'Edge', 'NativeMessagingHosts', ownedManifest),
      appData && path.join(appData, 'Google', 'Chrome', 'NativeMessagingHosts', ownedManifest),
      appData && path.join(appData, 'Chromium', 'NativeMessagingHosts', ownedManifest),
      local &&
        path.join(local, 'Microsoft', 'Edge', 'User Data', 'NativeMessagingHosts', legacyManifest),
      local &&
        path.join(local, 'Google', 'Chrome', 'User Data', 'NativeMessagingHosts', legacyManifest),
      appData && path.join(appData, 'Google', 'Chrome', 'NativeMessagingHosts', legacyManifest),
    ].filter(Boolean);
  }

  if (process.platform === 'darwin') {
    return [
      path.join(
        home,
        'Library',
        'Application Support',
        'Google',
        'Chrome',
        'NativeMessagingHosts',
        ownedManifest,
      ),
      path.join(
        home,
        'Library',
        'Application Support',
        'Chromium',
        'NativeMessagingHosts',
        ownedManifest,
      ),
      path.join(
        home,
        'Library',
        'Application Support',
        'Microsoft Edge',
        'NativeMessagingHosts',
        ownedManifest,
      ),
    ];
  }

  return [
    path.join(home, '.config', 'google-chrome', 'NativeMessagingHosts', ownedManifest),
    path.join(home, '.config', 'chromium', 'NativeMessagingHosts', ownedManifest),
    path.join(home, '.config', 'microsoft-edge', 'NativeMessagingHosts', ownedManifest),
    path.join('/etc', 'opt', 'chrome', 'native-messaging-hosts', ownedManifest),
    path.join('/etc', 'chromium', 'native-messaging-hosts', ownedManifest),
    path.join('/etc', 'opt', 'edge', 'native-messaging-hosts', ownedManifest),
  ];
}

export function resolveBridgeRootFromNativeHostManifest() {
  for (const manifest of nativeHostManifestCandidates()) {
    if (!fs.existsSync(manifest)) continue;
    try {
      const hostPath = JSON.parse(fs.readFileSync(manifest, 'utf8')).path;
      if (!hostPath) continue;
      const hostDirectory = path.dirname(hostPath);
      const packageRoot =
        path.basename(hostDirectory).toLowerCase() === 'dist'
          ? path.dirname(hostDirectory)
          : path.resolve(hostDirectory, '..');
      const validRoot = packageRootIfValid(packageRoot);
      if (validRoot) return validRoot;
    } catch {
      // Ignore malformed or stale manifests and continue with other discovery methods.
    }
  }
  return null;
}

function resolveFromCli() {
  const lookupCommand = process.platform === 'win32' ? 'where' : 'which';
  let firstShim;
  try {
    firstShim = execFileSync(lookupCommand, [BRIDGE_COMMAND_NAME], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .split(/\r?\n/)
      .map((entry) => entry.trim())
      .find(Boolean);
  } catch {
    return null;
  }
  if (!firstShim) return null;

  const shimDirectory = path.dirname(firstShim);
  for (const candidate of [
    path.join(shimDirectory, 'node_modules', BRIDGE_PACKAGE_NAME),
    path.join(shimDirectory, '..', 'node_modules', BRIDGE_PACKAGE_NAME),
  ]) {
    const validRoot = packageRootIfValid(path.resolve(candidate));
    if (validRoot) return validRoot;
  }

  for (const shim of [
    firstShim,
    `${firstShim}.cmd`,
    path.join(shimDirectory, `${BRIDGE_COMMAND_NAME}.cmd`),
  ]) {
    if (!fs.existsSync(shim) || fs.statSync(shim).isDirectory()) continue;
    const text = fs.readFileSync(shim, 'utf8');
    const escapedPackage = BRIDGE_PACKAGE_NAME.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match =
      text.match(new RegExp(`["']([^"']*${escapedPackage}[/\\\\]dist[/\\\\]cli\\.js)["']`, 'i')) ||
      text.match(new RegExp(`(\\S*${escapedPackage}[/\\\\]dist[/\\\\]cli\\.js)`, 'i'));
    if (!match) continue;
    const cliPath = path.resolve(
      path.dirname(shim),
      match[1].replace(/%dp0%[/\\]?/gi, `${path.dirname(shim)}${path.sep}`),
    );
    const validRoot = packageRootIfValid(path.resolve(path.dirname(cliPath), '..', '..'));
    if (validRoot) return validRoot;
  }
  return null;
}

export function resolveBridgeRoot() {
  if (process.env.EDGE_MCP_BRIDGE_ROOT) {
    const forced = packageRootIfValid(path.resolve(process.env.EDGE_MCP_BRIDGE_ROOT));
    if (forced) return forced;
  }

  const fromManifest = resolveBridgeRootFromNativeHostManifest();
  if (fromManifest) return fromManifest;

  const fromCli = resolveFromCli();
  if (fromCli) return fromCli;

  const roots = [];
  try {
    roots.push(npmGlobalRoot());
  } catch {
    // Continue with common installation locations.
  }
  for (const candidate of [
    process.env.APPDATA && path.join(process.env.APPDATA, 'npm', 'node_modules'),
    'D:\\Node\\node_global\\node_modules',
    'C:\\Program Files\\nodejs\\node_modules',
  ]) {
    if (candidate) roots.push(candidate);
  }

  for (const root of roots) {
    const validRoot = packageRootIfValid(path.join(root, BRIDGE_PACKAGE_NAME));
    if (validRoot) return validRoot;
  }

  try {
    return path.dirname(
      require.resolve(`${BRIDGE_PACKAGE_NAME}/package.json`, {
        paths: [...roots, process.cwd()],
      }),
    );
  } catch {
    return null;
  }
}

export function readBridgePackage(bridgeRoot) {
  return JSON.parse(fs.readFileSync(path.join(bridgeRoot, 'package.json'), 'utf8'));
}

export function mcpServerJsPath(bridgeRoot) {
  return path.join(bridgeRoot, 'dist', 'mcp', 'mcp-server.js');
}

export function isMultiSessionBridge(bridgeRoot) {
  const serverPath = mcpServerJsPath(bridgeRoot);
  if (!fs.existsSync(serverPath)) return false;
  const source = fs.readFileSync(serverPath, 'utf8');
  return source.includes('exports.createMcpServer') && !source.includes('if (exports.mcpServer)');
}

export function isOwnedListenerCommand(commandLine, port) {
  const normalized = String(commandLine || '')
    .replaceAll('\\', '/')
    .toLowerCase();

  if (Number(port) === 12306) {
    return (
      normalized.includes('/edge-mcp-bridge/dist/') &&
      (normalized.includes('/index.js') || normalized.includes('/native-messaging-host.js'))
    );
  }
  if (Number(port) === 12308) {
    return (
      normalized.includes('/middleware/gateway.mjs') ||
      /(^|[\s/])edge-mcp-gateway(?:\.cmd)?(?:\s|$)/.test(normalized)
    );
  }
  return false;
}

function listenerProcessIds(port) {
  if (process.platform === 'win32') {
    const output = execFileSync('netstat', ['-ano'], { encoding: 'utf8' });
    return [
      ...new Set(
        output
          .split(/\r?\n/)
          .filter((line) => line.includes(`:${port}`) && /LISTENING/i.test(line))
          .map((line) => line.trim().match(/(\d+)\s*$/)?.[1])
          .filter(Boolean),
      ),
    ];
  }

  try {
    return [
      ...new Set(
        execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], {
          encoding: 'utf8',
        })
          .split(/\s+/)
          .filter((entry) => /^\d+$/.test(entry)),
      ),
    ];
  } catch {
    return [];
  }
}

function processCommandLine(processId) {
  if (process.platform === 'win32') {
    return execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        `(Get-CimInstance Win32_Process -Filter "ProcessId = ${processId}").CommandLine`,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).trim();
  }
  return execFileSync('ps', ['-p', processId, '-o', 'command='], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

/** Stop only listeners that can be proven to belong to this project. */
export function killListenersOnPort(port) {
  const normalizedPort = Number(port);
  if (![12306, 12308].includes(normalizedPort)) {
    throw new Error(`Refusing to stop unsupported port: ${port}`);
  }

  let processIds;
  try {
    processIds = listenerProcessIds(normalizedPort);
  } catch (error) {
    throw new Error(`Cannot inspect listeners on port ${normalizedPort}: ${error.message}`);
  }

  const ownedProcesses = processIds.map((processId) => {
    let commandLine;
    try {
      commandLine = processCommandLine(processId);
    } catch (error) {
      throw new Error(
        `Refusing to stop PID ${processId} on port ${normalizedPort}: cannot verify ownership (${error.message})`,
      );
    }
    if (!isOwnedListenerCommand(commandLine, normalizedPort)) {
      throw new Error(
        `Refusing to stop PID ${processId} on port ${normalizedPort}: process is not owned by Edge MCP`,
      );
    }
    return processId;
  });

  for (const processId of ownedProcesses) {
    try {
      if (process.platform === 'win32') {
        execFileSync('taskkill', ['/PID', processId, '/F'], { stdio: 'ignore' });
      } else {
        execFileSync('kill', ['-TERM', processId], { stdio: 'ignore' });
      }
    } catch {
      // Process may have exited between validation and termination.
    }
  }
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
  const match = String(version).match(/v?(\d+)/);
  return match ? Number(match[1]) : 0;
}
