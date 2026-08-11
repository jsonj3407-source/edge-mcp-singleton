import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const repositoryRoot = path.resolve(__dirname, '..', '..', '..');
const releaseDirectory = path.join(repositoryRoot, 'releases', 'chrome-extension', 'latest');
const releaseZip = path.join(releaseDirectory, 'edge-mcp-extension-latest.zip');
const legacyBridgeZip = path.join(releaseDirectory, 'edge-mcp-bridge-latest.zip');
const legacyReleaseZip = path.join(releaseDirectory, 'chrome-mcp-server-lastest.zip');
const releaseReadme = path.join(repositoryRoot, 'releases', 'README.md');

describe('Chrome extension release artifact', () => {
  it('ships the owned production zip and retires the upstream artifact', () => {
    expect(fs.existsSync(releaseZip)).toBe(true);
    expect(fs.existsSync(legacyBridgeZip)).toBe(false);
    expect(fs.existsSync(legacyReleaseZip)).toBe(false);

    const zip = fs.readFileSync(releaseZip);
    expect([...zip.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(zip.byteLength).toBeLessThan(5 * 1024 * 1024);

    const sha256 = createHash('sha256').update(zip).digest('hex').toUpperCase();
    const readme = fs.readFileSync(releaseReadme, 'utf8');
    expect(readme).toContain('扩展版本：`1.0.0`');
    expect(readme).toContain(`SHA-256：\`${sha256}\``);
    expect(readme).toContain('edge-mcp-extension-latest.zip');
  });
});
