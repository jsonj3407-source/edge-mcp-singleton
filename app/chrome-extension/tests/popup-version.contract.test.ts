import { describe, expect, it } from 'vitest';
import { formatExtensionVersion } from '../entrypoints/popup/extension-version';

describe('popup extension version contract', () => {
  it('formats the manifest version for the popup footer', () => {
    expect(formatExtensionVersion('1.0.1')).toBe('v1.0.1');
  });

  it('rejects a missing manifest version', () => {
    expect(() => formatExtensionVersion('')).toThrow(/version/i);
  });
});
