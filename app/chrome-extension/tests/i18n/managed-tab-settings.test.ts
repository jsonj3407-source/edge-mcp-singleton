import { describe, expect, it, vi } from 'vitest';

import { getMessage } from '@/utils/i18n';

describe('managed tab setting translations', () => {
  it.each([
    ['maxConcurrentTabsLabel', 'Maximum Managed Tabs'],
    ['maxConcurrentTabsValidationError', 'Enter a whole number between 1 and 50.'],
    ['maxConcurrentTabsSaveError', 'Could not save the tab limit. Try again.'],
  ])('provides an English fallback for %s', (key, expected) => {
    (globalThis.chrome as unknown as { i18n: { getMessage: ReturnType<typeof vi.fn> } }).i18n = {
      getMessage: vi.fn(() => ''),
    };

    expect(getMessage(key)).toBe(expected);
  });
});
