import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const AUTOMATION_TAB_CREATORS = [
  'entrypoints/background/tools/browser/common.ts',
  'entrypoints/background/tools/browser/console.ts',
  'entrypoints/background/tools/browser/inject-script.ts',
  'entrypoints/background/tools/browser/web-fetcher.ts',
  'entrypoints/background/tools/browser/network-capture-debugger.ts',
  'entrypoints/background/tools/browser/network-capture-web-request.ts',
  'entrypoints/background/record-replay/rr-utils.ts',
  'entrypoints/background/record-replay/nodes/tabs.ts',
  'entrypoints/background/record-replay/actions/handlers/tabs.ts',
  'entrypoints/background/record-replay-v3/bootstrap.ts',
];

describe('automation tab creation policy', () => {
  it.each(AUTOMATION_TAB_CREATORS)('%s uses the shared managed-tab service', (relativePath) => {
    const source = readFileSync(resolve(process.cwd(), relativePath), 'utf8');

    expect(source).not.toMatch(/chrome\.tabs\.create\s*\(/);
    expect(source).not.toMatch(/chrome\.windows\.create\s*\(/);
  });
});
