import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const middlewareRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('configure dry-run never prints existing MCP configuration contents', (context) => {
  const fakeHome = mkdtempSync(join(tmpdir(), 'edge-mcp-configure-'));
  const cursorDirectory = join(fakeHome, '.cursor');
  const cursorConfig = join(cursorDirectory, 'mcp.json');
  const secret = 'test-secret-must-not-appear';
  mkdirSync(cursorDirectory, { recursive: true });
  writeFileSync(
    cursorConfig,
    `${JSON.stringify({ mcpServers: { database: { env: { PASSWORD: secret } } } }, null, 2)}\n`,
  );
  const originalConfig = readFileSync(cursorConfig, 'utf8');
  context.after(() => rmSync(fakeHome, { recursive: true, force: true }));

  const output = execFileSync(
    process.execPath,
    [resolve(middlewareRoot, 'scripts', 'configure.mjs'), '--dry-run', '--cursor-only'],
    {
      cwd: middlewareRoot,
      encoding: 'utf8',
      env: { ...process.env, HOME: fakeHome, USERPROFILE: fakeHome },
    },
  );

  assert.match(output, /\[dry-run\] would write/);
  assert.doesNotMatch(output, new RegExp(secret));
  assert.equal(readFileSync(cursorConfig, 'utf8'), originalConfig);
});
