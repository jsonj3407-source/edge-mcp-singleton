#!/usr/bin/env node
/**
 * Merge edge-mcp into Cursor mcp.json and optionally Codex config.toml.
 * Idempotent: does not wipe unrelated servers.
 *
 * Usage:
 *   node scripts/configure.mjs
 *   node scripts/configure.mjs --cursor-only
 *   node scripts/configure.mjs --codex-only
 *   node scripts/configure.mjs --dry-run
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { launcherPath, nodeMajor } from './lib/bridge.mjs';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const cursorOnly = args.has('--cursor-only');
const codexOnly = args.has('--codex-only');
const doCursor = !codexOnly;
const doCodex = !cursorOnly;

const home = os.homedir();
const launcher = launcherPath().replace(/\\/g, '/');
const nodeCmd = process.execPath.replace(/\\/g, '/');

if (nodeMajor() < 20) {
  console.warn(`[configure] warning: Node ${process.version} < 20; prefer Node 20+ for launcher`);
}

function ensureDir(p) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
}

function writeFile(p, content) {
  if (dryRun) {
    console.log(`[dry-run] would write ${p}`);
    console.log(content.slice(0, 400) + (content.length > 400 ? '\n…' : ''));
    return;
  }
  ensureDir(p);
  fs.writeFileSync(p, content, 'utf8');
  console.log(`[configure] wrote ${p}`);
}

if (doCursor) {
  const mcpPath = path.join(home, '.cursor', 'mcp.json');
  let data = { mcpServers: {} };
  if (fs.existsSync(mcpPath)) {
    try {
      data = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
    } catch (e) {
      throw new Error(`Invalid JSON in ${mcpPath}: ${e.message}`);
    }
  }
  if (!data.mcpServers || typeof data.mcpServers !== 'object') data.mcpServers = {};

  data.mcpServers['edge-mcp'] = {
    type: 'stdio',
    command: nodeCmd,
    args: [launcher],
  };

  writeFile(mcpPath, `${JSON.stringify(data, null, 2)}\n`);
}

if (doCodex) {
  const codexPath = path.join(home, '.codex', 'config.toml');
  const block = [
    '',
    '# --- edge-mcp-singleton (managed) ---',
    '[mcp_servers.edge-mcp]',
    `command = ${JSON.stringify(nodeCmd)}`,
    `args = [${JSON.stringify(launcher)}]`,
    'startup_timeout_sec = 30',
    '# --- end edge-mcp-singleton ---',
    '',
  ].join('\n');

  let existing = '';
  if (fs.existsSync(codexPath)) existing = fs.readFileSync(codexPath, 'utf8');

  const start = '# --- edge-mcp-singleton (managed) ---';
  const end = '# --- end edge-mcp-singleton ---';
  let next;
  if (existing.includes(start) && existing.includes(end)) {
    const before = existing.slice(0, existing.indexOf(start));
    const after = existing.slice(existing.indexOf(end) + end.length);
    next = `${before.trimEnd()}\n${block}${after.replace(/^\r?\n/, '')}`;
  } else if (existing.includes('[mcp_servers.edge-mcp]')) {
    // Replace a prior hand-written section roughly by appending managed block and leaving a comment
    next = `${existing.trimEnd()}\n${block}`;
    console.warn('[configure] found existing [mcp_servers.edge-mcp]; appended managed block — review duplicates');
  } else {
    next = `${existing.trimEnd()}${existing.trim() ? '\n' : ''}${block}`;
  }

  writeFile(codexPath, next.endsWith('\n') ? next : `${next}\n`);
}

console.log('[configure] edge-mcp entry →', nodeCmd, launcher);
console.log('[configure] restart Cursor / Codex after configure');
