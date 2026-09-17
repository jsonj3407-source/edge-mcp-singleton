import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const extensionRoot = resolve(import.meta.dirname, '..');
const repositoryRoot = resolve(extensionRoot, '..', '..');

function source(path: string): string {
  return readFileSync(resolve(extensionRoot, path), 'utf8');
}

function extensionIdFromPublicKey(publicKey: string): string {
  const digest = createHash('sha256').update(Buffer.from(publicKey, 'base64')).digest();
  return [...digest.subarray(0, 16)]
    .flatMap((byte) => [byte >> 4, byte & 0x0f])
    .map((nibble) => String.fromCharCode('a'.charCodeAt(0) + nibble))
    .join('');
}

describe('owned extension identity', () => {
  it('ships a stable Edge MCP public key and a new extension ID', () => {
    const identityPath = resolve(extensionRoot, 'extension.identity.json');
    expect(existsSync(identityPath)).toBe(true);

    const identity = JSON.parse(readFileSync(identityPath, 'utf8')) as {
      extensionId: string;
      publicKey: string;
    };
    expect(identity.extensionId).toBe(extensionIdFromPublicKey(identity.publicKey));
    expect(identity.extensionId).toMatch(/^[a-p]{32}$/);
    expect(identity.extensionId).not.toBe('hbdgbgagpkpjffpklnamcljpakneikee');

    const config = source('wxt.config.ts');
    expect(config).toContain("import extensionIdentity from './extension.identity.json'");
    expect(config).toContain("key: env.mode === 'store' ? undefined : extensionIdentity.publicKey");
    expect(config).not.toContain('CHROME_EXTENSION_KEY');
  });

  it('creates a store-specific archive without development identity or source maps', () => {
    const packageJson = JSON.parse(source('package.json')) as {
      scripts?: Record<string, string>;
    };
    const config = source('wxt.config.ts');

    expect(packageJson.scripts?.['zip:store']).toBe('wxt zip --mode store');
    expect(config).toContain("key: env.mode === 'store' ? undefined : extensionIdentity.publicKey");
    expect(config).toContain("sourcemap: env.command === 'serve'");
  });

  it('does not request permissions that have no implementation', () => {
    const config = source('wxt.config.ts');

    expect(config).not.toContain("'declarativeNetRequest'");
    expect(config).not.toContain("'activeTab'");
  });

  it('uses only edge-mcp channels across injected and background scripts', () => {
    for (const path of [
      'public/inject-scripts/inject-bridge.js',
      'public/inject-scripts/screenshot-helper.js',
      'entrypoints/background/tools/browser/userscript.ts',
      'entrypoints/background/tools/browser/inject-script.ts',
    ]) {
      const contents = source(path);
      expect(contents, path).not.toMatch(/chrome-mcp/i);
    }

    expect(source('public/inject-scripts/inject-bridge.js')).toContain('edge-mcp:execute');
  });

  it('keeps executable prompt scripts on the owned event namespace', () => {
    const prompt = readFileSync(resolve(repositoryRoot, 'prompt/excalidraw-prompt.md'), 'utf8');

    expect(prompt).not.toMatch(/chrome-mcp:/i);
    expect(prompt).toContain('edge-mcp:execute');
    expect(prompt).toContain('edge-mcp:response');
  });

  it('uses Edge MCP wording in the English settings title', () => {
    const messages = JSON.parse(source('public/_locales/en/messages.json')) as Record<
      string,
      { message: string }
    >;
    expect(messages.userscriptsManagerTitle.message).toBe('Edge MCP Settings');
  });

  it('does not reference competing browsers in localized store descriptions', () => {
    for (const locale of ['de', 'en', 'ja', 'ko', 'zh_CN', 'zh_TW']) {
      const messages = JSON.parse(source(`public/_locales/${locale}/messages.json`)) as Record<
        string,
        { message: string }
      >;

      expect(messages.extensionDescription.message, locale).not.toMatch(/chrome|크롬/i);
    }
  });

  it('does not ship starter-template branding', () => {
    expect(existsSync(resolve(extensionRoot, 'public/wxt.svg'))).toBe(false);
    expect(source('README.md')).toContain('# Edge MCP Extension');
    expect(source('README.md')).not.toContain('# WXT + Vue 3');
  });
});
