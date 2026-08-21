import { beforeEach, describe, expect, it, vi } from 'vitest';

const tabPolicy = vi.hoisted(() => ({
  createTab: vi.fn(),
  createWindow: vi.fn(),
}));

vi.mock('@/entrypoints/background/tab-policy', () => ({
  managedTabs: tabPolicy,
}));

vi.mock('@/entrypoints/background/tools/browser/gif-recorder', () => ({
  captureFrameOnAction: vi.fn(),
  isAutoCaptureActive: vi.fn(() => false),
}));

import { navigateTool } from '@/entrypoints/background/tools/browser/common';

function installChromeMock(candidateTabs: chrome.tabs.Tab[]) {
  const tabs = {
    query: vi.fn(async () => candidateTabs),
    get: vi.fn(async (tabId: number) => candidateTabs.find((tab) => tab.id === tabId)),
    update: vi.fn(async () => undefined),
  };
  const windows = {
    getLastFocused: vi.fn(async () => ({ id: 9 })),
    get: vi.fn(async () => ({ id: 9 })),
    update: vi.fn(async () => undefined),
  };

  vi.stubGlobal('chrome', {
    runtime: {},
    tabs,
    windows,
  });

  return { tabs, windows };
}

describe('NavigateTool managed tab limit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns TAB_LIMIT_REACHED without creating a tab when no URL can be reused', async () => {
    const { tabs } = installChromeMock([]);
    tabPolicy.createTab.mockRejectedValueOnce(
      Object.assign(new Error('TAB_LIMIT_REACHED: managed tab limit reached'), {
        code: 'TAB_LIMIT_REACHED',
      }),
    );

    const result = await navigateTool.execute({ url: 'https://new.example/path' });

    expect(result.isError).toBe(true);
    expect(result.content[0]).toMatchObject({
      type: 'text',
      text: expect.stringContaining('TAB_LIMIT_REACHED'),
    });
    expect(tabPolicy.createTab).toHaveBeenCalledTimes(1);
    expect(tabs.update).not.toHaveBeenCalled();
  });

  it('reuses an existing URL even when creating another managed tab would fail', async () => {
    const existingTab = {
      id: 17,
      windowId: 4,
      url: 'https://existing.example/path',
    } as chrome.tabs.Tab;
    const { tabs } = installChromeMock([existingTab]);

    const result = await navigateTool.execute({ url: existingTab.url, background: true });

    expect(result.isError).toBe(false);
    expect(tabPolicy.createTab).not.toHaveBeenCalled();
    expect(tabPolicy.createWindow).not.toHaveBeenCalled();
    expect(tabs.get).toHaveBeenCalledWith(existingTab.id);
  });

  it('activates a reused tab by default without focusing its window', async () => {
    const existingTab = {
      id: 18,
      windowId: 5,
      url: 'https://background.example/path',
    } as chrome.tabs.Tab;
    const { tabs, windows } = installChromeMock([existingTab]);

    const result = await navigateTool.execute({ url: existingTab.url });

    expect(result.isError).toBe(false);
    expect(tabs.update).toHaveBeenCalledWith(existingTab.id, { active: true });
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('creates an active tab in the existing window by default without focusing the window', async () => {
    const { windows } = installChromeMock([]);
    tabPolicy.createTab.mockResolvedValueOnce({
      id: 19,
      windowId: 9,
      url: 'https://new-background.example/path',
    } as chrome.tabs.Tab);

    const result = await navigateTool.execute({ url: 'https://new-background.example/path' });

    expect(result.isError).toBe(false);
    expect(tabPolicy.createTab).toHaveBeenCalledWith({
      url: 'https://new-background.example/path',
      windowId: 9,
      active: true,
    });
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('does not create a new window merely because viewport dimensions are provided', async () => {
    installChromeMock([]);
    tabPolicy.createTab.mockResolvedValueOnce({
      id: 21,
      windowId: 9,
      url: 'https://sized.example/path',
    } as chrome.tabs.Tab);

    const result = await navigateTool.execute({
      url: 'https://sized.example/path',
      width: 1280,
      height: 720,
    });

    expect(result.isError).toBe(false);
    expect(tabPolicy.createWindow).not.toHaveBeenCalled();
    expect(tabPolicy.createTab).toHaveBeenCalledWith({
      url: 'https://sized.example/path',
      windowId: 9,
      active: true,
    });
  });

  it('does not focus the browser window even when background is false', async () => {
    const existingTab = {
      id: 20,
      windowId: 6,
      url: 'https://foreground.example/path',
    } as chrome.tabs.Tab;
    const { tabs, windows } = installChromeMock([existingTab]);

    const result = await navigateTool.execute({ url: existingTab.url, background: false });

    expect(result.isError).toBe(false);
    expect(tabs.update).toHaveBeenCalledWith(existingTab.id, { active: true });
    expect(windows.update).not.toHaveBeenCalled();
  });
});
