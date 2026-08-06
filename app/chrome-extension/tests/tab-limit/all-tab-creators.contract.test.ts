import { readFileSync, readdirSync } from 'node:fs';
import { relative, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const BACKGROUND_ROOT = resolve(process.cwd(), 'entrypoints/background');
const DIRECT_CREATE_ALLOWLIST = new Set([
  'entrypoints/background/index.ts',
  'entrypoints/background/tab-policy/index.ts',
]);

function collectTypeScriptFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return collectTypeScriptFiles(path);
    return entry.isFile() && entry.name.endsWith('.ts') ? [path] : [];
  });
}

describe('automation tab creation policy', () => {
  it('routes every background tab creation through the managed-tab service', () => {
    const bypasses = collectTypeScriptFiles(BACKGROUND_ROOT).flatMap((absolutePath) => {
      const relativePath = relative(process.cwd(), absolutePath).replaceAll('\\', '/');
      if (DIRECT_CREATE_ALLOWLIST.has(relativePath)) return [];

      const source = readFileSync(absolutePath, 'utf8');
      return /chrome\.(tabs|windows)\.create\s*\(/.test(source) ? [relativePath] : [];
    });

    expect(bypasses).toEqual([]);
  });
});
