import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const policyMessageKeys = [
  'focusPolicyLabel',
  'focusPolicyNever',
  'focusPolicyAlways',
  'focusPolicyAgent',
  'windowPolicyLabel',
  'windowPolicyNew',
  'windowPolicyReuse',
  'protectUserTabsLabel',
] as const;

function readLocale(locale: string): Record<string, { message?: string }> {
  return JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, `../public/_locales/${locale}/messages.json`),
      'utf8',
    ),
  );
}

describe('popup browser policy localization', () => {
  it.each(['zh_CN', 'zh_TW', 'en', 'de', 'ja', 'ko'])(
    'defines every policy label in %s',
    (locale) => {
      const messages = readLocale(locale);
      for (const key of policyMessageKeys) {
        expect(messages[key]?.message?.trim(), `${locale}.${key}`).toBeTruthy();
      }
    },
  );

  it('uses localized text for the user-tab protection control', () => {
    const popup = readFileSync(
      resolve(import.meta.dirname, '../entrypoints/popup/App.vue'),
      'utf8',
    );
    expect(popup).toContain("getMessage('protectUserTabsLabel')");
    expect(popup).not.toContain('>\n                  Protect user-opened tabs\n');
  });

  it('provides distinct Chinese and English policy labels', () => {
    const chinese = readLocale('zh_CN');
    const english = readLocale('en');
    for (const key of policyMessageKeys) {
      expect(chinese[key].message).not.toBe(english[key].message);
    }
  });
});
