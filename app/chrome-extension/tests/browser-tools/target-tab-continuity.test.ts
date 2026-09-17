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

vi.mock('@/entrypoints/background/element-marker/element-marker-storage', () => ({
  listMarkersForUrl: vi.fn(async () => []),
}));

import { closeTabsTool, navigateTool } from '@/entrypoints/background/tools/browser/common';
import { resetRememberedBrowserTarget } from '@/entrypoints/background/tools/base-browser';
import { clickTool, fillTool } from '@/entrypoints/background/tools/browser/interaction';
import { readPageTool } from '@/entrypoints/background/tools/browser/read-page';
import { screenshotTool } from '@/entrypoints/background/tools/browser/screenshot';
import { webFetcherTool } from '@/entrypoints/background/tools/browser/web-fetcher';
import {
  networkDebuggerStartTool,
  networkDebuggerStopTool,
} from '@/entrypoints/background/tools/browser/network-capture-debugger';
import {
  networkCaptureStartTool,
  networkCaptureStopTool,
} from '@/entrypoints/background/tools/browser/network-capture-web-request';
import { networkCaptureTool } from '@/entrypoints/background/tools/browser/network-capture';
import { bookmarkAddTool } from '@/entrypoints/background/tools/browser/bookmark';
import { TOOL_NAMES, TOOL_SCHEMAS } from 'edge-mcp-shared';

type TabTargetTool = {
  execute: (input: { tabId: number }) => Promise<{
    isError?: boolean;
    content: Array<{ type: string; text?: string }>;
  }>;
};

let onActivatedListener: ((activeInfo: chrome.tabs.TabActiveInfo) => void) | undefined;
let onRemovedListener: ((tabId: number, removeInfo: chrome.tabs.TabRemoveInfo) => void) | undefined;

function parseResult(result: { content: Array<{ type: string; text?: string }> }) {
  const text = result.content.find((item) => item.type === 'text')?.text;
  if (!text) throw new Error('Expected a text tool result');
  return JSON.parse(text);
}

function installChromeMock(
  initialActiveTab: chrome.tabs.Tab,
  additionalTabs: chrome.tabs.Tab[] = [],
) {
  const currentWindowId = initialActiveTab.windowId;
  const activeTabsByWindow = new Map<number, chrome.tabs.Tab>([
    [initialActiveTab.windowId, initialActiveTab],
  ]);
  const knownTabs = new Map<number, chrome.tabs.Tab>(
    [initialActiveTab, ...additionalTabs].map((tab) => [tab.id!, tab]),
  );

  const tabs = {
    query: vi.fn(async (query: chrome.tabs.QueryInfo) => {
      if (query.url) return Array.from(knownTabs.values());
      if (!query.active) return [];
      if (typeof query.windowId === 'number') {
        const activeTab = activeTabsByWindow.get(query.windowId);
        return activeTab ? [activeTab] : [];
      }
      const activeTab = activeTabsByWindow.get(currentWindowId);
      return activeTab ? [activeTab] : [];
    }),
    get: vi.fn(async (tabId: number) => knownTabs.get(tabId)),
    update: vi.fn(async (tabId: number, update: chrome.tabs.UpdateProperties) => {
      const tab = knownTabs.get(tabId);
      if (tab && update.active) activeTabsByWindow.set(tab.windowId, tab);
      return tab;
    }),
    remove: vi.fn(async (tabId: number) => {
      knownTabs.delete(tabId);
    }),
    onActivated: {
      addListener: vi.fn((listener: (activeInfo: chrome.tabs.TabActiveInfo) => void) => {
        onActivatedListener = listener;
      }),
    },
    onRemoved: {
      addListener: vi.fn(
        (listener: (tabId: number, removeInfo: chrome.tabs.TabRemoveInfo) => void) => {
          onRemovedListener = listener;
        },
      ),
    },
  };
  const windows = {
    getLastFocused: vi.fn(async () => ({ id: initialActiveTab.windowId })),
    get: vi.fn(async () => ({ id: initialActiveTab.windowId })),
    update: vi.fn(async () => ({ id: initialActiveTab.windowId })),
  };

  tabPolicy.createTab.mockImplementation(async (options: chrome.tabs.CreateProperties) => {
    const created = {
      id: 202,
      windowId: options.windowId ?? initialActiveTab.windowId,
      url: options.url,
      title: 'Target page',
      active: options.active,
    } as chrome.tabs.Tab;
    knownTabs.set(created.id!, created);
    if (options.active) activeTabsByWindow.set(created.windowId, created);
    return created;
  });

  vi.stubGlobal('chrome', {
    runtime: {},
    tabs,
    windows,
    bookmarks: {
      getChildren: vi.fn(async () => [{ id: '1', title: 'Bookmarks bar', parentId: '0' }]),
      create: vi.fn(async (bookmark) => ({ id: 'bookmark-1', ...bookmark })),
      get: vi.fn(async (id: string) => {
        if (id === 'bookmark-1') return [{ id, parentId: '1' }];
        if (id === '1') return [{ id, title: 'Bookmarks bar', parentId: '0' }];
        if (id === '0') return [{ id, title: '' }];
        return [];
      }),
    },
  });

  return { knownTabs, tabs, windows };
}

describe('browser tool target tab continuity', () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    resetRememberedBrowserTarget();
    networkCaptureStartTool.captureData.clear();
    (
      networkDebuggerStartTool as unknown as { captureData: Map<number, unknown> }
    ).captureData.clear();
  });

  it('reads the tab opened by the preceding default navigation without stealing window focus', async () => {
    const originalTab = {
      id: 101,
      windowId: 9,
      url: 'https://original.example/',
      title: 'Original page',
      active: true,
    } as chrome.tabs.Tab;
    const { windows } = installChromeMock(originalTab);
    vi.spyOn(readPageTool as any, 'injectContentScript').mockResolvedValue(undefined);
    const sendMessage = vi.spyOn(readPageTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      pageContent: '- document "Target page"',
      refMap: [],
      viewport: { width: 1280, height: 720, dpr: 1 },
      stats: { processed: 1, included: 1, durationMs: 1 },
    });

    const navigateResult = await navigateTool.execute({ url: 'https://target.example/' });
    const readResult = await readPageTool.execute({ depth: 0 });

    expect(navigateResult.isError).toBe(false);
    expect(readResult.isError).toBe(false);
    expect(sendMessage).toHaveBeenCalledWith(
      202,
      expect.objectContaining({ action: 'generateAccessibilityTree' }),
    );
    expect(parseResult(readResult)).toMatchObject({
      tabId: 202,
      windowId: 9,
      url: 'https://target.example/',
      title: 'Target page',
    });
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('returns target identity from read, click, and fill results', async () => {
    const tab = {
      id: 303,
      windowId: 12,
      url: 'https://identity.example/form',
      title: 'Identity form',
      active: true,
    } as chrome.tabs.Tab;
    installChromeMock(tab);

    vi.spyOn(readPageTool as any, 'injectContentScript').mockResolvedValue(undefined);
    vi.spyOn(readPageTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      pageContent: '- document "Identity form"',
      refMap: [],
      viewport: { width: 1280, height: 720, dpr: 1 },
      stats: { processed: 1, included: 1, durationMs: 1 },
    });
    vi.spyOn(clickTool as any, 'injectContentScript').mockResolvedValue(undefined);
    vi.spyOn(clickTool as any, 'sendMessageToTab').mockResolvedValue({
      message: 'clicked',
      navigationOccurred: false,
    });
    vi.spyOn(fillTool as any, 'injectContentScript').mockResolvedValue(undefined);
    vi.spyOn(fillTool as any, 'sendMessageToTab').mockResolvedValue({ message: 'filled' });

    const readResult = await readPageTool.execute({ tabId: tab.id, depth: 0 });
    const clickResult = await clickTool.execute({ tabId: tab.id, ref: 'ref_1' });
    const fillResult = await fillTool.execute({ tabId: tab.id, ref: 'ref_2', value: 'hello' });

    for (const result of [readResult, clickResult, fillResult]) {
      expect(parseResult(result)).toMatchObject({
        tabId: tab.id,
        windowId: tab.windowId,
        url: tab.url,
        title: tab.title,
      });
    }
  });

  it('keeps no-tabId follow-up tools on a reused tab in another window', async () => {
    const foregroundTab = {
      id: 401,
      windowId: 21,
      url: 'https://foreground.example/',
      title: 'Foreground page',
      active: true,
    } as chrome.tabs.Tab;
    const reusedTab = {
      id: 402,
      windowId: 22,
      url: 'https://target.example/path',
      title: 'Reused target',
      active: false,
    } as chrome.tabs.Tab;
    const { windows } = installChromeMock(foregroundTab, [reusedTab]);
    vi.spyOn(readPageTool as any, 'injectContentScript').mockResolvedValue(undefined);
    const sendMessage = vi.spyOn(readPageTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      pageContent: '- document "Reused target"',
      refMap: [],
      viewport: { width: 1280, height: 720, dpr: 1 },
      stats: { processed: 1, included: 1, durationMs: 1 },
    });

    await navigateTool.execute({ url: reusedTab.url });
    const readResult = await readPageTool.execute({ depth: 0 });

    expect(sendMessage).toHaveBeenCalledWith(
      reusedTab.id,
      expect.objectContaining({ action: 'generateAccessibilityTree' }),
    );
    expect(parseResult(readResult)).toMatchObject({
      tabId: reusedTab.id,
      windowId: reusedTab.windowId,
      url: reusedTab.url,
      title: reusedTab.title,
    });
    expect(windows.update).not.toHaveBeenCalled();
  });

  it('keeps web content fetching on a reused tab in another window', async () => {
    const foregroundTab = {
      id: 411,
      windowId: 23,
      url: 'https://foreground.example/',
      title: 'Foreground page',
      active: true,
    } as chrome.tabs.Tab;
    const reusedTab = {
      id: 412,
      windowId: 24,
      url: 'https://content.example/path',
      title: 'Content target',
      active: false,
    } as chrome.tabs.Tab;
    installChromeMock(foregroundTab, [reusedTab]);
    vi.spyOn(webFetcherTool as any, 'injectContentScript').mockResolvedValue(undefined);
    const sendMessage = vi.spyOn(webFetcherTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      textContent: 'target content',
    });

    await navigateTool.execute({ url: reusedTab.url });
    const result = await webFetcherTool.execute({ textContent: true });

    expect(result.isError).toBe(false);
    expect(sendMessage).toHaveBeenCalledWith(
      reusedTab.id,
      expect.objectContaining({ action: 'getTextContent' }),
    );
  });

  it.each([
    ['webRequest', networkCaptureStartTool],
    ['debugger', networkDebuggerStartTool],
  ])(
    'starts %s network capture on the remembered cross-window target without focusing Edge',
    async (_backend, captureTool) => {
      const foregroundTab = {
        id: 413,
        windowId: 23,
        url: 'https://foreground.example/',
        title: 'Foreground page',
        active: true,
      } as chrome.tabs.Tab;
      const reusedTab = {
        id: 414,
        windowId: 24,
        url: 'https://capture.example/path',
        title: 'Capture target',
        active: false,
      } as chrome.tabs.Tab;
      const { windows } = installChromeMock(foregroundTab, [reusedTab]);
      const startCapture = vi
        .spyOn(captureTool as any, 'startCaptureForTab')
        .mockResolvedValue(undefined);

      await navigateTool.execute({ url: reusedTab.url });
      const result = await captureTool.execute({});

      expect(result.isError).toBe(false);
      expect(startCapture).toHaveBeenCalledWith(
        reusedTab.id,
        expect.objectContaining({ includeStatic: false }),
      );
      expect(windows.update).not.toHaveBeenCalled();
    },
  );

  it('forwards explicit target identity when stopping unified network capture', async () => {
    const tab = {
      id: 415,
      windowId: 24,
      url: 'https://capture.example/path',
      title: 'Capture target',
      active: true,
    } as chrome.tabs.Tab;
    installChromeMock(tab);
    networkCaptureStartTool.captureData.set(tab.id!, {} as any);
    const stopCapture = vi.spyOn(networkCaptureStopTool, 'execute').mockResolvedValue({
      content: [{ type: 'text', text: JSON.stringify({ success: true, tabId: tab.id }) }],
      isError: false,
    });

    const result = await networkCaptureTool.execute({
      action: 'stop',
      tabId: tab.id,
      windowId: tab.windowId,
    } as any);

    expect(result.isError).toBe(false);
    expect(stopCapture).toHaveBeenCalledWith({ tabId: tab.id, windowId: tab.windowId });
  });

  it.each([
    ['webRequest', networkCaptureStartTool, networkCaptureStopTool],
    ['debugger', networkDebuggerStartTool, networkDebuggerStopTool],
  ])(
    'stops only the explicit %s capture and preserves captures in other tabs',
    async (_backend, startTool, stopTool) => {
      const targetTab = {
        id: 420,
        windowId: 29,
        url: 'https://capture-target.example/',
        active: true,
      } as chrome.tabs.Tab;
      const otherTab = {
        id: 421,
        windowId: 30,
        url: 'https://capture-other.example/',
        active: true,
      } as chrome.tabs.Tab;
      installChromeMock(targetTab, [otherTab]);
      const captureData = (startTool as unknown as { captureData: Map<number, unknown> })
        .captureData;
      captureData.set(targetTab.id!, {});
      captureData.set(otherTab.id!, {});
      const stopCapture = vi
        .spyOn(startTool as any, 'stopCapture')
        .mockImplementation(async (...args: unknown[]) => {
          const [tabId] = args as [number];
          captureData.delete(tabId);
          return { success: true, data: { requests: [], requestCount: 0 } };
        });

      const result = await (stopTool as unknown as TabTargetTool).execute({
        tabId: targetTab.id!,
      });

      expect(result.isError).toBe(false);
      expect(stopCapture).toHaveBeenCalledTimes(1);
      expect(stopCapture).toHaveBeenCalledWith(targetTab.id);
      expect(captureData.has(otherTab.id!)).toBe(true);
    },
  );

  it.each([
    ['webRequest', networkCaptureStartTool, networkCaptureStopTool],
    ['debugger', networkDebuggerStartTool, networkDebuggerStopTool],
  ])(
    'rejects an explicit %s stop target that is not being captured',
    async (_backend, startTool, stopTool) => {
      const targetTab = {
        id: 422,
        windowId: 31,
        url: 'https://not-captured.example/',
        active: true,
      } as chrome.tabs.Tab;
      const capturedTab = {
        id: 423,
        windowId: 32,
        url: 'https://captured.example/',
        active: true,
      } as chrome.tabs.Tab;
      installChromeMock(targetTab, [capturedTab]);
      const captureData = (startTool as unknown as { captureData: Map<number, unknown> })
        .captureData;
      captureData.set(capturedTab.id!, {});
      const stopCapture = vi.spyOn(startTool as any, 'stopCapture').mockResolvedValue({
        success: true,
        data: { requests: [], requestCount: 0 },
      });

      const result = await (stopTool as unknown as TabTargetTool).execute({
        tabId: targetTab.id!,
      });

      expect(result.isError).toBe(true);
      const errorText = result.content.find((item) => item.type === 'text')?.text;
      expect(errorText).toContain(String(targetTab.id));
      expect(stopCapture).not.toHaveBeenCalled();
      expect(captureData.has(capturedTab.id!)).toBe(true);
    },
  );

  it('closes the remembered cross-window target when no tab IDs are provided', async () => {
    const foregroundTab = {
      id: 416,
      windowId: 25,
      url: 'https://foreground.example/',
      active: true,
    } as chrome.tabs.Tab;
    const reusedTab = {
      id: 417,
      windowId: 26,
      url: 'https://close.example/',
      active: false,
    } as chrome.tabs.Tab;
    const { tabs } = installChromeMock(foregroundTab, [reusedTab]);

    await navigateTool.execute({ url: reusedTab.url });
    const result = await closeTabsTool.execute({});

    expect(result.isError).toBe(false);
    expect(tabs.remove).toHaveBeenCalledWith(reusedTab.id);
  });

  it('bookmarks the remembered cross-window target when no URL is provided', async () => {
    const foregroundTab = {
      id: 418,
      windowId: 27,
      url: 'https://foreground.example/',
      title: 'Foreground page',
      active: true,
    } as chrome.tabs.Tab;
    const reusedTab = {
      id: 419,
      windowId: 28,
      url: 'https://bookmark.example/',
      title: 'Bookmark target',
      active: false,
    } as chrome.tabs.Tab;
    installChromeMock(foregroundTab, [reusedTab]);

    await navigateTool.execute({ url: reusedTab.url });
    const result = await bookmarkAddTool.execute({});

    expect(result.isError).toBe(false);
    expect(chrome.bookmarks.create).toHaveBeenCalledWith(
      expect.objectContaining({ url: reusedTab.url, title: reusedTab.title }),
    );
  });

  it('renews remembered target continuity during a long page workflow', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    const foregroundTab = {
      id: 421,
      windowId: 25,
      url: 'https://foreground.example/',
      title: 'Foreground page',
      active: true,
    } as chrome.tabs.Tab;
    const reusedTab = {
      id: 422,
      windowId: 26,
      url: 'https://long-page.example/',
      title: 'Long page',
      active: false,
    } as chrome.tabs.Tab;
    installChromeMock(foregroundTab, [reusedTab]);
    vi.spyOn(readPageTool as any, 'injectContentScript').mockResolvedValue(undefined);
    const sendMessage = vi.spyOn(readPageTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      pageContent: '- document "Long page"',
      refMap: [],
      viewport: { width: 1280, height: 720, dpr: 1 },
      stats: { processed: 1, included: 1, durationMs: 1 },
    });

    await navigateTool.execute({ url: reusedTab.url });
    vi.advanceTimersByTime(20_000);
    await readPageTool.execute({ depth: 0 });
    vi.advanceTimersByTime(20_000);
    await readPageTool.execute({ depth: 0 });

    expect(sendMessage).toHaveBeenNthCalledWith(
      2,
      reusedTab.id,
      expect.objectContaining({ action: 'generateAccessibilityTree' }),
    );
  });

  it('follows a user-activated tab across windows', async () => {
    const foregroundTab = {
      id: 424,
      windowId: 33,
      url: 'https://foreground.example/',
      active: true,
    } as chrome.tabs.Tab;
    const activatedTab = {
      id: 425,
      windowId: 34,
      url: 'https://user-activated.example/',
      active: true,
    } as chrome.tabs.Tab;
    installChromeMock(foregroundTab, [activatedTab]);
    vi.spyOn(readPageTool as any, 'injectContentScript').mockResolvedValue(undefined);
    const sendMessage = vi.spyOn(readPageTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      pageContent: '- document "Activated"',
      refMap: [],
      viewport: { width: 1280, height: 720, dpr: 1 },
      stats: { processed: 1, included: 1, durationMs: 1 },
    });

    expect(onActivatedListener).toBeTypeOf('function');
    onActivatedListener?.({ tabId: activatedTab.id!, windowId: activatedTab.windowId });
    await readPageTool.execute({ depth: 0 });

    expect(sendMessage).toHaveBeenCalledWith(
      activatedTab.id,
      expect.objectContaining({ action: 'generateAccessibilityTree' }),
    );
  });

  it('clears the remembered target when that tab is removed', async () => {
    const foregroundTab = {
      id: 426,
      windowId: 35,
      url: 'https://foreground.example/',
      active: true,
    } as chrome.tabs.Tab;
    const removedTab = {
      id: 427,
      windowId: 36,
      url: 'https://removed.example/',
      active: false,
    } as chrome.tabs.Tab;
    installChromeMock(foregroundTab, [removedTab]);
    vi.spyOn(readPageTool as any, 'injectContentScript').mockResolvedValue(undefined);
    const sendMessage = vi.spyOn(readPageTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      pageContent: '- document "Foreground"',
      refMap: [],
      viewport: { width: 1280, height: 720, dpr: 1 },
      stats: { processed: 1, included: 1, durationMs: 1 },
    });

    await navigateTool.execute({ url: removedTab.url });
    expect(onRemovedListener).toBeTypeOf('function');
    onRemovedListener?.(removedTab.id!, {
      windowId: removedTab.windowId,
      isWindowClosing: false,
    });
    await readPageTool.execute({ depth: 0 });

    expect(sendMessage).toHaveBeenCalledWith(
      foregroundTab.id,
      expect.objectContaining({ action: 'generateAccessibilityTree' }),
    );
  });

  it('does not report stale page identity when a click starts navigation', async () => {
    const tab = {
      id: 501,
      windowId: 31,
      url: 'https://before.example/',
      title: 'Before navigation',
      active: true,
    } as chrome.tabs.Tab;
    const { knownTabs } = installChromeMock(tab);
    vi.spyOn(clickTool as any, 'injectContentScript').mockResolvedValue(undefined);
    vi.spyOn(clickTool as any, 'sendMessageToTab').mockImplementation(async () => {
      knownTabs.set(tab.id!, {
        ...tab,
        status: 'loading',
        url: 'https://after.example/',
        title: 'Before navigation',
      });
      return {
        message: 'clicked',
        navigationOccurred: false,
      };
    });

    const result = await clickTool.execute({
      tabId: tab.id,
      ref: 'ref_1',
    });

    expect(parseResult(result)).toMatchObject({
      tabId: tab.id,
      windowId: tab.windowId,
      url: null,
      title: null,
      pageIdentityStatus: 'navigation-pending',
    });
  });

  it('rejects an invalid explicit tabId instead of falling back to the remembered target', async () => {
    const tab = {
      id: 601,
      windowId: 41,
      url: 'https://remembered.example/',
      title: 'Remembered target',
      active: true,
    } as chrome.tabs.Tab;
    installChromeMock(tab);
    vi.spyOn(readPageTool as any, 'injectContentScript').mockResolvedValue(undefined);
    const sendMessage = vi.spyOn(readPageTool as any, 'sendMessageToTab').mockResolvedValue({
      success: true,
      pageContent: '- document "Remembered target"',
      refMap: [],
      viewport: { width: 1280, height: 720, dpr: 1 },
      stats: { processed: 1, included: 1, durationMs: 1 },
    });

    await readPageTool.execute({ tabId: tab.id, depth: 0 });
    const invalidResult = await readPageTool.execute({ tabId: 999, depth: 0 });

    expect(invalidResult.isError).toBe(true);
    const errorContent = invalidResult.content[0];
    expect(errorContent?.type).toBe('text');
    if (errorContent?.type !== 'text') throw new Error('Expected a text error result');
    expect(errorContent.text).toContain('999');
    expect(sendMessage).toHaveBeenCalledTimes(1);
  });

  it('returns a structured screenshot error for an invalid explicit tabId', async () => {
    const tab = {
      id: 701,
      windowId: 51,
      url: 'https://screenshot.example/',
      active: true,
    } as chrome.tabs.Tab;
    installChromeMock(tab);

    const result = await screenshotTool.execute({ tabId: 999 });

    expect(result.isError).toBe(true);
    const errorContent = result.content[0];
    expect(errorContent?.type).toBe('text');
    if (errorContent?.type !== 'text') throw new Error('Expected a text error result');
    expect(errorContent.text).toContain('999');
  });

  it('describes default navigation as active-tab continuity without window focus', () => {
    const navigateSchema = TOOL_SCHEMAS.find(
      (schema) => schema.name === TOOL_NAMES.BROWSER.NAVIGATE,
    );
    const backgroundProperty = navigateSchema?.inputSchema.properties?.background as
      | { description?: string }
      | undefined;
    const backgroundDescription = backgroundProperty?.description;

    expect(backgroundDescription).toContain('Default: false');
    expect(backgroundDescription).toContain('does not focus the browser window');
    expect(backgroundDescription).toContain('new window');
  });

  it('exposes explicit tab and window targeting for all stateful page tools', () => {
    const toolNames = [
      TOOL_NAMES.BROWSER.NETWORK_REQUEST,
      TOOL_NAMES.BROWSER.NETWORK_CAPTURE,
      TOOL_NAMES.BROWSER.HANDLE_DIALOG,
      TOOL_NAMES.BROWSER.PERFORMANCE_START_TRACE,
      TOOL_NAMES.BROWSER.PERFORMANCE_STOP_TRACE,
      TOOL_NAMES.BROWSER.PERFORMANCE_ANALYZE_INSIGHT,
      TOOL_NAMES.BROWSER.CLOSE_TABS,
      TOOL_NAMES.BROWSER.BOOKMARK_ADD,
    ];

    for (const toolName of toolNames) {
      const schema = TOOL_SCHEMAS.find((candidate) => candidate.name === toolName);
      expect(schema?.inputSchema.properties).toHaveProperty('tabId');
      expect(schema?.inputSchema.properties).toHaveProperty('windowId');
    }
  });

  it('describes implicit targets as remembered-or-active and exposes web window targeting', () => {
    for (const schema of TOOL_SCHEMAS) {
      const tabIdProperty = schema.inputSchema.properties?.tabId as
        | { description?: string }
        | undefined;
      if (!tabIdProperty?.description) continue;
      expect(tabIdProperty.description).not.toMatch(/current active tab|default: active tab/i);
    }

    const webContentSchema = TOOL_SCHEMAS.find(
      (schema) => schema.name === TOOL_NAMES.BROWSER.WEB_FETCHER,
    );
    const computerSchema = TOOL_SCHEMAS.find(
      (schema) => schema.name === TOOL_NAMES.BROWSER.COMPUTER,
    );
    expect(webContentSchema?.inputSchema.properties).toHaveProperty('windowId');
    expect(computerSchema?.inputSchema.properties).toHaveProperty('windowId');
  });
});
