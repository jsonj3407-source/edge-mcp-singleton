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

import { navigateTool } from '@/entrypoints/background/tools/browser/common';
import { clickTool, fillTool } from '@/entrypoints/background/tools/browser/interaction';
import { readPageTool } from '@/entrypoints/background/tools/browser/read-page';
import { TOOL_NAMES, TOOL_SCHEMAS } from 'edge-mcp-shared';

function parseResult(result: { content: Array<{ type: string; text?: string }> }) {
  const text = result.content.find((item) => item.type === 'text')?.text;
  if (!text) throw new Error('Expected a text tool result');
  return JSON.parse(text);
}

function installChromeMock(initialActiveTab: chrome.tabs.Tab) {
  let activeTab = initialActiveTab;
  const knownTabs = new Map<number, chrome.tabs.Tab>([[initialActiveTab.id!, initialActiveTab]]);

  const tabs = {
    query: vi.fn(async (query: chrome.tabs.QueryInfo) => (query.active ? [activeTab] : [])),
    get: vi.fn(async (tabId: number) => knownTabs.get(tabId)),
    update: vi.fn(async (tabId: number, update: chrome.tabs.UpdateProperties) => {
      const tab = knownTabs.get(tabId);
      if (tab && update.active) activeTab = tab;
      return tab;
    }),
  };
  const windows = {
    getLastFocused: vi.fn(async () => ({ id: initialActiveTab.windowId })),
    get: vi.fn(async () => ({ id: initialActiveTab.windowId })),
    update: vi.fn(async () => ({ id: initialActiveTab.windowId })),
  };

  tabPolicy.createTab.mockImplementation(async (options: chrome.tabs.CreateProperties) => {
    const created = {
      id: 202,
      windowId: options.windowId,
      url: options.url,
      title: 'Target page',
      active: options.active,
    } as chrome.tabs.Tab;
    knownTabs.set(created.id!, created);
    if (options.active) activeTab = created;
    return created;
  });

  vi.stubGlobal('chrome', {
    runtime: {},
    tabs,
    windows,
  });

  return { tabs, windows };
}

describe('browser tool target tab continuity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it('describes default navigation as active-tab continuity without window focus', () => {
    const navigateSchema = TOOL_SCHEMAS.find(
      (schema) => schema.name === TOOL_NAMES.BROWSER.NAVIGATE,
    );
    const backgroundDescription = navigateSchema?.inputSchema.properties?.background?.description;

    expect(backgroundDescription).toContain('Default: false');
    expect(backgroundDescription).toContain('does not focus the browser window');
  });
});
