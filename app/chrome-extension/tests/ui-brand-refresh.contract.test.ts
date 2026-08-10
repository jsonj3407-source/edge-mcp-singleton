import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const extensionRoot = resolve(import.meta.dirname, '..');

function source(path: string): string {
  return readFileSync(resolve(extensionRoot, path), 'utf8');
}

function pngDimensions(path: string): { width: number; height: number } {
  const png = readFileSync(resolve(extensionRoot, path));
  expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
  return {
    width: png.readUInt32BE(16),
    height: png.readUInt32BE(20),
  };
}

describe('browser extension brand refresh', () => {
  it('uses one shared brand mark across user-facing extension surfaces', () => {
    const brandMark = source('entrypoints/shared/components/BrandMark.vue');
    expect(brandMark).toContain('aria-hidden="true"');
    expect(brandMark).toContain('brand-mark__bridge');

    for (const path of [
      'entrypoints/popup/App.vue',
      'entrypoints/options/App.vue',
      'entrypoints/welcome/App.vue',
      'entrypoints/sidepanel/components/SidepanelNavigator.vue',
    ]) {
      expect(source(path), path).toContain('BrandMark');
    }
  });

  it('uses product-specific document titles instead of upstream placeholders', () => {
    expect(source('entrypoints/popup/index.html')).toContain('<title>Edge MCP</title>');
    expect(source('entrypoints/options/index.html')).toContain('<title>Edge MCP 设置</title>');
  });

  it('makes popup status and icon-only actions accessible', () => {
    const popup = source('entrypoints/popup/App.vue');
    expect(popup).toContain('class="brand-lockup"');
    expect(popup).toContain('service-overview');
    expect(popup).toContain('role="status"');
    expect(popup).toContain('aria-live="polite"');
    expect(popup).toContain(':aria-label="getMessage(\'refreshStatusButton\')"');
    expect(popup).toContain('aria-label="开启页面编辑模式"');
    expect(popup).toContain('aria-label="开启元素标注"');
    expect(popup).toContain('id="max-concurrent-tabs"');
  });

  it('keeps workflow and marker navigation visible in the side panel header', () => {
    const navigator = source('entrypoints/sidepanel/components/SidepanelNavigator.vue');
    expect(navigator).toContain('class="sidepanel-bar"');
    expect(navigator).toContain('aria-label="侧边栏功能"');
    expect(navigator).toContain("selectTab('workflows')");
    expect(navigator).toContain("selectTab('element-markers')");
    expect(navigator).not.toContain('useFloatingDrag');
  });

  it.each([16, 32, 48, 96, 128])(
    'ships a real %ipx manifest icon instead of a duplicated source bitmap',
    (size) => {
      const path = `public/icon/${size}.png`;
      expect(pngDimensions(path)).toEqual({ width: size, height: size });
      expect(statSync(resolve(extensionRoot, path)).size).toBeLessThan(64 * 1024);
    },
  );

  it('keeps an editable vector source for the product mark', () => {
    const logo = source('public/brand/edge-mcp-mark.svg');
    expect(logo).toContain('viewBox="0 0 128 128"');
    expect(logo).toContain('aria-label="Edge MCP Bridge"');
  });
});
