import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_FOCUS_POLICY,
  DEFAULT_MAX_CONCURRENT_TABS,
  DEFAULT_USER_TAB_PROTECTION,
  DEFAULT_WINDOW_POLICY,
  MAX_MAX_CONCURRENT_TABS,
  ManagedTabService,
  TabLimitReachedError,
} from '@/entrypoints/background/tab-policy/managed-tab-service';

type StoredValues = Record<string, unknown>;

function createStorage(initial: StoredValues = {}) {
  let values = { ...initial };
  return {
    get: vi.fn(async (keys: string | string[]) => {
      const requested = Array.isArray(keys) ? keys : [keys];
      return Object.fromEntries(requested.map((key) => [key, values[key]]));
    }),
    set: vi.fn(async (next: StoredValues) => {
      values = { ...values, ...next };
    }),
    values: () => ({ ...values }),
  };
}

function createService(
  options: {
    limit?: number;
    managedIds?: number[];
    managedWindowId?: number;
    windowPolicy?: 'new' | 'reuse';
    focusPolicy?: 'never' | 'always' | 'agent';
    lastFocusedWindowId?: number;
  } = {},
) {
  let nextTabId = 100;
  const local = createStorage({
    ...(options.limit === undefined ? {} : { maxConcurrentTabs: options.limit }),
    ...(options.windowPolicy === undefined ? {} : { browserWindowPolicy: options.windowPolicy }),
    ...(options.focusPolicy === undefined ? {} : { browserFocusPolicy: options.focusPolicy }),
  });
  const session = createStorage({
    managedTabIds: options.managedIds ?? [],
    managedWindowId: options.managedWindowId,
  });
  const tabs = {
    query: vi.fn(async () =>
      (options.managedIds ?? []).map((id) => ({
        id,
        windowId: options.managedWindowId ?? 9,
      })),
    ),
    create: vi.fn(async (properties: chrome.tabs.CreateProperties) => ({
      id: nextTabId++,
      windowId: properties.windowId,
      url: properties.url,
    })),
    remove: vi.fn(async () => undefined),
  };
  const windows = {
    get: vi.fn(async (windowId: number) => ({ id: windowId })),
    getAll: vi.fn(async () => [{ id: 4 }, { id: 9 }]),
    getLastFocused: vi.fn(async () => ({ id: options.lastFocusedWindowId ?? 9 })),
    create: vi.fn(async () => ({
      id: 1,
      tabs: [{ id: nextTabId++, windowId: 1 }],
    })),
    update: vi.fn(async (windowId: number) => ({ id: windowId })),
    remove: vi.fn(async () => undefined),
  };
  return {
    local,
    session,
    tabs,
    windows,
    service: new ManagedTabService({
      local: local as never,
      session: session as never,
      tabs: tabs as never,
      windows: windows as never,
    }),
  };
}

describe('ManagedTabService settings', () => {
  it('uses the default when no value has been stored', async () => {
    const { service } = createService();
    await expect(service.getLimit()).resolves.toBe(DEFAULT_MAX_CONCURRENT_TABS);
  });

  it.each([0, -1, 1.5, Number.NaN, MAX_MAX_CONCURRENT_TABS + 1])(
    'rejects an invalid limit: %s',
    async (value) => {
      const { service, local } = createService({ limit: 4 });
      await expect(service.setLimit(value)).rejects.toThrow(/integer between/i);
      expect(local.values().maxConcurrentTabs).toBe(4);
    },
  );

  it('persists and resolves focus and window policies', async () => {
    const { service, local } = createService();
    await expect(service.getFocusPolicy()).resolves.toBe(DEFAULT_FOCUS_POLICY);
    await expect(service.getWindowPolicy()).resolves.toBe(DEFAULT_WINDOW_POLICY);

    await service.setFocusPolicy('agent');
    await service.setWindowPolicy('new');

    expect(local.values()).toMatchObject({
      browserFocusPolicy: 'agent',
      browserWindowPolicy: 'new',
    });
    await expect(service.shouldActivate(true)).resolves.toBe(true);
    await expect(service.shouldActivate(false)).resolves.toBe(false);
  });

  it('enforces never and always focus policies over an agent request', async () => {
    const { service } = createService();
    await service.setFocusPolicy('never');
    await expect(service.shouldActivate(true)).resolves.toBe(false);
    await service.setFocusPolicy('always');
    await expect(service.shouldActivate(false)).resolves.toBe(true);
  });

  it('tracks user-tab protection and managed ownership', async () => {
    const { service } = createService({ managedIds: [7] });
    await expect(service.getUserTabProtection()).resolves.toBe(DEFAULT_USER_TAB_PROTECTION);
    await service.setUserTabProtection(true);
    await expect(service.getUserTabProtection()).resolves.toBe(true);
    await expect(service.isManagedTab(7)).resolves.toBe(true);
    await expect(service.isManagedTab(8)).resolves.toBe(false);
  });
});

describe('ManagedTabService capacity', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('allows only one of two concurrent creates when one slot remains', async () => {
    const { service, tabs } = createService({ limit: 2, managedIds: [7] });

    const results = await Promise.allSettled([
      service.createTab({ url: 'https://one.example' }),
      service.createTab({ url: 'https://two.example' }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(tabs.create).toHaveBeenCalledTimes(1);
    expect(
      (results.find((result) => result.status === 'rejected') as PromiseRejectedResult).reason,
    ).toBeInstanceOf(TabLimitReachedError);
  });

  it('releases a slot after a managed tab closes', async () => {
    const { service } = createService({ limit: 1, managedIds: [7] });
    await expect(service.createTab({})).rejects.toMatchObject({ code: 'TAB_LIMIT_REACHED' });

    await service.releaseTab(7);

    await expect(service.createTab({})).resolves.toMatchObject({ id: 100 });
  });

  it('releases a reservation when browser tab creation fails', async () => {
    const { service, tabs } = createService({ limit: 1 });
    tabs.create.mockRejectedValueOnce(new Error('browser rejected create'));

    await expect(service.createTab({})).rejects.toThrow('browser rejected create');
    await expect(service.createTab({})).resolves.toMatchObject({ id: 100 });
  });

  it('counts a newly created window against the same limit', async () => {
    const { service, tabs, windows } = createService({ limit: 1, windowPolicy: 'new' });
    await expect(service.createWindow({ url: 'https://one.example' })).resolves.toMatchObject({
      id: 1,
    });

    await expect(service.createTab({ url: 'https://two.example' })).rejects.toMatchObject({
      code: 'TAB_LIMIT_REACHED',
      limit: 1,
      current: 1,
    });
    expect(windows.create).toHaveBeenCalledTimes(1);
    expect(tabs.create).not.toHaveBeenCalled();
  });

  it('reuses one dedicated managed window for subsequent managed tabs', async () => {
    const { service, session, tabs, windows } = createService({
      limit: 3,
      windowPolicy: 'new',
    });

    const first = await service.createWindow({ url: 'https://one.example', focused: false });
    const second = await service.createWindow({ url: 'https://two.example', focused: false });

    expect(first.id).toBe(1);
    expect(second.id).toBe(1);
    expect(windows.create).toHaveBeenCalledTimes(1);
    expect(tabs.create).toHaveBeenCalledWith({
      url: 'https://two.example',
      windowId: 1,
      active: false,
    });
    expect(session.values()).toMatchObject({
      managedWindowId: 1,
      managedTabIds: [100, 101],
    });
  });

  it.each([
    { policy: 'never', requested: true, focused: false },
    { policy: 'always', requested: false, focused: true },
    { policy: 'agent', requested: false, focused: false },
    { policy: 'agent', requested: true, focused: true },
  ] as const)(
    'enforces $policy focus on the first managed window (requested=$requested)',
    async ({ policy, requested, focused }) => {
      const { service, windows } = createService({ windowPolicy: 'new', focusPolicy: policy });

      await service.createWindow({ url: 'https://example.com', focused: requested });

      expect(windows.create).toHaveBeenCalledWith({
        url: 'https://example.com',
        focused,
      });
      expect(windows.update).not.toHaveBeenCalled();
    },
  );

  it.each([
    { policy: 'never', requested: true, focused: false },
    { policy: 'always', requested: false, focused: true },
    { policy: 'agent', requested: false, focused: false },
    { policy: 'agent', requested: true, focused: true },
  ] as const)(
    'enforces $policy focus when reusing the managed window (requested=$requested)',
    async ({ policy, requested, focused }) => {
      const { service, tabs, windows } = createService({
        windowPolicy: 'new',
        focusPolicy: policy,
        managedIds: [7],
        managedWindowId: 4,
      });

      await service.createWindow({ url: 'https://example.com', focused: requested });

      expect(windows.create).not.toHaveBeenCalled();
      if (focused) {
        expect(windows.update).toHaveBeenCalledWith(4, { focused: true });
        expect(tabs.create.mock.invocationCallOrder[0]).toBeLessThan(
          windows.update.mock.invocationCallOrder[0],
        );
      } else expect(windows.update).not.toHaveBeenCalled();
      expect(tabs.create).toHaveBeenCalledWith({
        url: 'https://example.com',
        windowId: 4,
        active: focused,
      });
    },
  );

  it('routes createTab into the dedicated managed window', async () => {
    const { service, tabs, windows } = createService({
      limit: 3,
      managedIds: [7],
      managedWindowId: 4,
      windowPolicy: 'new',
    });

    const tab = await service.createTab({ url: 'https://two.example', active: false });

    expect(tab.windowId).toBe(4);
    expect(windows.create).not.toHaveBeenCalled();
    expect(tabs.create).toHaveBeenCalledWith({
      url: 'https://two.example',
      windowId: 4,
      active: false,
    });
  });

  it('does not create a window in existing-window mode', async () => {
    const { service, tabs, windows } = createService({ windowPolicy: 'reuse' });

    await expect(service.createWindow({ url: 'https://one.example' })).resolves.toMatchObject({
      id: 9,
    });

    expect(windows.create).not.toHaveBeenCalled();
    expect(tabs.create).toHaveBeenCalledWith(
      expect.objectContaining({ windowId: 9, url: 'https://one.example' }),
    );
  });

  it('enforces never on tab creation even when the caller requests an active tab', async () => {
    const { service, tabs } = createService({ windowPolicy: 'reuse', focusPolicy: 'never' });

    await service.createTab({ url: 'https://example.com', active: true });

    expect(tabs.create).toHaveBeenCalledWith({
      url: 'https://example.com',
      windowId: 9,
      active: false,
    });
  });

  it('excludes the dedicated agent window in existing-window mode', async () => {
    const { service, tabs, windows } = createService({
      managedIds: [7],
      managedWindowId: 4,
      windowPolicy: 'reuse',
      lastFocusedWindowId: 4,
    });

    await expect(service.createTab({ url: 'https://user-window.example' })).resolves.toMatchObject({
      windowId: 9,
    });

    expect(windows.getAll).toHaveBeenCalled();
    expect(tabs.create).toHaveBeenCalledWith(expect.objectContaining({ windowId: 9 }));
  });

  it('drops stale managed ids when restoring service-worker state', async () => {
    const { service, session, tabs } = createService({ limit: 2, managedIds: [7, 8] });
    tabs.query.mockResolvedValueOnce([{ id: 8, windowId: 9 }]);

    await service.initialize();

    expect(session.values().managedTabIds).toEqual([8]);
    await expect(service.createTab({})).resolves.toMatchObject({ id: 100 });
  });

  it('closes a newly created tab when its managed id cannot be persisted', async () => {
    const { service, session, tabs } = createService({ limit: 1 });
    await service.initialize();
    session.set.mockRejectedValueOnce(new Error('session storage unavailable'));

    await expect(service.createTab({})).rejects.toThrow('session storage unavailable');

    expect(tabs.remove).toHaveBeenCalledWith(100);
    await expect(service.createTab({})).resolves.toMatchObject({ id: 101 });
  });

  it('closes an untrackable window instead of leaking an unmanaged tab', async () => {
    const { service, tabs, windows } = createService({ limit: 1, windowPolicy: 'new' });
    windows.create.mockResolvedValueOnce({ id: 5, tabs: [] });
    tabs.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

    await expect(service.createWindow({})).rejects.toThrow(/trackable tab/i);

    expect(windows.remove).toHaveBeenCalledWith(5);
  });

  it('moves ownership to the replacement tab id', async () => {
    const { service, session } = createService({ limit: 1, managedIds: [7] });

    await service.replaceTab(8, 7);

    expect(session.values().managedTabIds).toEqual([8]);
    await service.releaseTab(8);
    await expect(service.createTab({})).resolves.toMatchObject({ id: 100 });
  });

  it('keeps the replacement id in memory when persisting it fails', async () => {
    const { service, session } = createService({ limit: 1, managedIds: [7] });
    await service.initialize();
    session.set.mockRejectedValueOnce(new Error('session storage unavailable'));

    await expect(service.replaceTab(8, 7)).rejects.toThrow('session storage unavailable');

    await service.releaseTab(8);
    await expect(service.createTab({})).resolves.toMatchObject({ id: 100 });
  });
});
