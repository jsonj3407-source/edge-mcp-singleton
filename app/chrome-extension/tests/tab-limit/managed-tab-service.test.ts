import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_MAX_CONCURRENT_TABS,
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

function createService(options: { limit?: number; managedIds?: number[] } = {}) {
  let nextTabId = 100;
  const local = createStorage(
    options.limit === undefined ? {} : { maxConcurrentTabs: options.limit },
  );
  const session = createStorage({ managedTabIds: options.managedIds ?? [] });
  const tabs = {
    query: vi.fn(async () => (options.managedIds ?? []).map((id) => ({ id }))),
    create: vi.fn(async () => ({ id: nextTabId++ })),
    remove: vi.fn(async () => undefined),
  };
  const windows = {
    create: vi.fn(async () => ({ id: 1, tabs: [{ id: nextTabId++ }] })),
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
    const { service, tabs, windows } = createService({ limit: 1 });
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

  it('drops stale managed ids when restoring service-worker state', async () => {
    const { service, session, tabs } = createService({ limit: 2, managedIds: [7, 8] });
    tabs.query.mockResolvedValueOnce([{ id: 8 }]);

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
    const { service, tabs, windows } = createService({ limit: 1 });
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
