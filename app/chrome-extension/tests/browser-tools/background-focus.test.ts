import { beforeEach, describe, expect, it, vi } from 'vitest';

const tabPolicy = vi.hoisted(() => ({
  createTab: vi.fn(),
  getFocusPolicy: vi.fn(async () => 'agent'),
}));

vi.mock('@/entrypoints/background/tab-policy', () => ({
  managedTabs: tabPolicy,
}));

import { consoleTool } from '@/entrypoints/background/tools/browser/console';
import { injectScriptTool } from '@/entrypoints/background/tools/browser/inject-script';
import { webFetcherTool } from '@/entrypoints/background/tools/browser/web-fetcher';

function installChromeMock(tab: chrome.tabs.Tab) {
  const tabs = {
    get: vi.fn(async () => tab),
    query: vi.fn(async () => [tab]),
    update: vi.fn(async () => tab),
  };
  const windows = {
    update: vi.fn(async () => ({ id: tab.windowId })),
  };

  vi.stubGlobal('chrome', {
    runtime: {},
    tabs,
    windows,
    scripting: {
      executeScript: vi.fn(async () => []),
    },
  });

  return { tabs, windows };
}

describe('browser tool background focus policy', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reads web content without activating or focusing an explicit tab by default', async () => {
    const tab = {
      id: 31,
      windowId: 7,
      url: 'https://content.example/',
    } as chrome.tabs.Tab;
    const { tabs, windows } = installChromeMock(tab);
    vi.spyOn(webFetcherTool as any, 'injectContentScript').mockResolvedValue(undefined);
    vi.spyOn(webFetcherTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      textContent: 'content',
    });

    const result = await webFetcherTool.execute({ tabId: tab.id });

    expect(result.isError).toBe(false);
    expect(tabs.update).not.toHaveBeenCalled();
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('does not focus web content when foreground was requested under never', async () => {
    tabPolicy.getFocusPolicy.mockResolvedValueOnce('never');
    const tab = { id: 36, windowId: 7, url: 'https://content.example/' } as chrome.tabs.Tab;
    const { tabs, windows } = installChromeMock(tab);
    vi.spyOn(webFetcherTool as any, 'injectContentScript').mockResolvedValue(undefined);
    vi.spyOn(webFetcherTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      textContent: 'content',
    });

    const result = await webFetcherTool.execute({ tabId: tab.id, background: false });

    expect(result.isError).toBe(false);
    expect(tabs.update).not.toHaveBeenCalled();
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('reuses a console URL without activating or focusing it by default', async () => {
    const tab = {
      id: 32,
      windowId: 8,
      url: 'https://console.example/',
    } as chrome.tabs.Tab;
    const { tabs, windows } = installChromeMock(tab);

    const result = await (consoleTool as any).navigateToUrl(tab.url);

    expect(result).toBe(tab);
    expect(tabs.update).not.toHaveBeenCalled();
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('does not focus a console URL when foreground was requested under never', async () => {
    tabPolicy.getFocusPolicy.mockResolvedValueOnce('never');
    const tab = { id: 34, windowId: 8, url: 'https://console.example/' } as chrome.tabs.Tab;
    const { tabs, windows } = installChromeMock(tab);

    await (consoleTool as any).navigateToUrl(tab.url, false);

    expect(tabs.update).not.toHaveBeenCalled();
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('injects a script without activating or focusing an explicit tab by default', async () => {
    const tab = {
      id: 33,
      windowId: 9,
      url: 'https://script.example/',
    } as chrome.tabs.Tab;
    const { tabs, windows } = installChromeMock(tab);

    const result = await injectScriptTool.execute({
      tabId: tab.id,
      type: 'ISOLATED' as any,
      jsScript: 'globalThis.injected = true;',
    });

    expect(result.isError).toBe(false);
    expect(tabs.update).not.toHaveBeenCalled();
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('does not focus an injected script target when foreground was requested under never', async () => {
    tabPolicy.getFocusPolicy.mockResolvedValueOnce('never');
    const tab = { id: 35, windowId: 9, url: 'https://script.example/' } as chrome.tabs.Tab;
    const { tabs, windows } = installChromeMock(tab);

    const result = await injectScriptTool.execute({
      tabId: tab.id,
      background: false,
      type: 'ISOLATED' as any,
      jsScript: 'globalThis.injected = true;',
    });

    expect(result.isError).toBe(false);
    expect(tabs.update).not.toHaveBeenCalled();
    expect(windows.update).not.toHaveBeenCalled();
  });
});
