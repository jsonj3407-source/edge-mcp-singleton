#!/usr/bin/env node
/**
 * Restore mcp-chrome-bridge dist from backup created by patch-bridge.mjs
 */
import fs from 'fs';
import {
  resolveBridgeRoot,
  mcpServerJsPath,
  isBridgePatched,
  BACKUP_SUFFIX,
} from './lib/bridge.mjs';

const bridgeRoot = resolveBridgeRoot();
if (!bridgeRoot) {
  console.error('[unpatch-bridge] mcp-chrome-bridge not found');
  process.exit(1);
}

const target = mcpServerJsPath(bridgeRoot);
const backup = target + BACKUP_SUFFIX;

if (!fs.existsSync(backup)) {
  if (!isBridgePatched(bridgeRoot)) {
    console.log('[unpatch-bridge] not patched and no backup — nothing to do');
    process.exit(0);
  }
  console.error(`[unpatch-bridge] patched but backup missing: ${backup}`);
  console.error('[unpatch-bridge] reinstall bridge: npm i -g mcp-chrome-bridge@1.0.31');
  process.exit(1);
}

fs.copyFileSync(backup, target);
console.log('[unpatch-bridge] restored', target);
try {
  fs.unlinkSync(backup);
} catch {
  /* keep backup if unlink fails */
}
console.log('[unpatch-bridge] done — restart Native Host / extension');
