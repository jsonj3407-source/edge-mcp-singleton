import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatExtensionVersion } from '../entrypoints/popup/extension-version';

const extensionPackage = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../package.json'), 'utf8'),
) as { version: string };

describe('popup extension version contract', () => {
  it('formats the manifest version for the popup footer', () => {
    expect(formatExtensionVersion('1.0.1')).toBe('v1.0.1');
  });

  it('rejects a missing manifest version', () => {
    expect(() => formatExtensionVersion('')).toThrow(/version/i);
  });

  it('uses the same release version as the bridge candidate', () => {
    expect(extensionPackage.version).toBe('1.0.32');
  });
});
