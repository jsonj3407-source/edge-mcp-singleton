export const DEFAULT_MAX_CONCURRENT_TABS = 8;
export const MIN_MAX_CONCURRENT_TABS = 1;
export const MAX_MAX_CONCURRENT_TABS = 50;

export const TAB_LIMIT_STORAGE_KEY = 'maxConcurrentTabs';
export const MANAGED_TAB_IDS_STORAGE_KEY = 'managedTabIds';

interface StorageArea {
  get(keys: string | string[]): Promise<Record<string, unknown>>;
  set(values: Record<string, unknown>): Promise<void>;
}

interface TabsApi {
  query(queryInfo: chrome.tabs.QueryInfo): Promise<chrome.tabs.Tab[]>;
  create(createProperties: chrome.tabs.CreateProperties): Promise<chrome.tabs.Tab>;
  remove(tabId: number): Promise<void>;
}

interface WindowsApi {
  create(createData?: chrome.windows.CreateData): Promise<chrome.windows.Window>;
  remove(windowId: number): Promise<void>;
}

interface ManagedTabServiceDependencies {
  local: StorageArea;
  session: StorageArea;
  tabs: TabsApi;
  windows: WindowsApi;
}

export class TabLimitReachedError extends Error {
  readonly code = 'TAB_LIMIT_REACHED';
  readonly retryable = true;

  constructor(
    readonly limit: number,
    readonly current: number,
  ) {
    super(
      `TAB_LIMIT_REACHED: ${current} managed browser tabs are open; ` +
        `close one or raise the configured limit of ${limit}`,
    );
    this.name = 'TabLimitReachedError';
  }
}

export class ManagedTabService {
  private managedTabIds = new Set<number>();
  private initialized = false;
  private operationQueue: Promise<void> = Promise.resolve();

  constructor(private readonly dependencies: ManagedTabServiceDependencies) {}

  async initialize(): Promise<void> {
    await this.withLock(async () => this.initializeLocked());
  }

  async getLimit(): Promise<number> {
    const stored = await this.dependencies.local.get(TAB_LIMIT_STORAGE_KEY);
    const value = stored[TAB_LIMIT_STORAGE_KEY];
    return isValidTabLimit(value) ? value : DEFAULT_MAX_CONCURRENT_TABS;
  }

  async setLimit(limit: number): Promise<void> {
    if (!isValidTabLimit(limit)) {
      throw new RangeError(
        `Tab limit must be an integer between ${MIN_MAX_CONCURRENT_TABS} and ${MAX_MAX_CONCURRENT_TABS}`,
      );
    }
    await this.dependencies.local.set({ [TAB_LIMIT_STORAGE_KEY]: limit });
  }

  async createTab(createProperties: chrome.tabs.CreateProperties): Promise<chrome.tabs.Tab> {
    return this.withLock(async () => {
      await this.initializeLocked();
      await this.assertCapacityLocked(1);

      const tab = await this.dependencies.tabs.create(createProperties);
      if (typeof tab.id !== 'number') {
        throw new Error('Browser created a tab without an id');
      }

      try {
        await this.addManagedTabsLocked([tab.id]);
      } catch (error) {
        await this.rollbackCreatedTabLocked(tab.id, error);
      }
      return tab;
    });
  }

  async createWindow(createData?: chrome.windows.CreateData): Promise<chrome.windows.Window> {
    return this.withLock(async () => {
      await this.initializeLocked();
      const requestedTabs = Array.isArray(createData?.url) ? Math.max(1, createData.url.length) : 1;
      await this.assertCapacityLocked(requestedTabs);

      const window = await this.dependencies.windows.create(createData);
      let tabIds = (window.tabs ?? [])
        .map((tab) => tab.id)
        .filter((id): id is number => typeof id === 'number');
      if (tabIds.length === 0 && typeof window.id === 'number') {
        try {
          const windowTabs = await this.dependencies.tabs.query({ windowId: window.id });
          tabIds = windowTabs
            .map((tab) => tab.id)
            .filter((id): id is number => typeof id === 'number');
        } catch (error) {
          await this.rollbackCreatedWindowLocked(window.id, [], error);
        }
      }
      if (tabIds.length === 0) {
        if (typeof window.id === 'number') {
          await this.dependencies.windows.remove(window.id);
        }
        throw new Error('Browser created a window without a trackable tab');
      }

      try {
        if (tabIds.length > requestedTabs) {
          await this.assertCapacityLocked(tabIds.length);
        }
        await this.addManagedTabsLocked(tabIds);
      } catch (error) {
        await this.rollbackCreatedWindowLocked(window.id, tabIds, error);
      }
      return window;
    });
  }

  async releaseTab(tabId: number): Promise<void> {
    await this.withLock(async () => {
      await this.initializeLocked();
      if (!this.managedTabIds.has(tabId)) return;
      const nextIds = new Set(this.managedTabIds);
      nextIds.delete(tabId);
      this.managedTabIds = nextIds;
      await this.persistManagedTabsLocked();
    });
  }

  async replaceTab(addedTabId: number, removedTabId: number): Promise<void> {
    await this.withLock(async () => {
      await this.initializeLocked();
      if (!this.managedTabIds.has(removedTabId)) return;

      const nextIds = new Set(this.managedTabIds);
      nextIds.delete(removedTabId);
      nextIds.add(addedTabId);
      this.managedTabIds = nextIds;
      await this.persistManagedTabsLocked();
    });
  }

  private async initializeLocked(): Promise<void> {
    if (this.initialized) return;

    const [stored, openTabs] = await Promise.all([
      this.dependencies.session.get(MANAGED_TAB_IDS_STORAGE_KEY),
      this.dependencies.tabs.query({}),
    ]);
    const storedIds = Array.isArray(stored[MANAGED_TAB_IDS_STORAGE_KEY])
      ? stored[MANAGED_TAB_IDS_STORAGE_KEY].filter(
          (id): id is number => typeof id === 'number' && Number.isInteger(id),
        )
      : [];
    const openIds = new Set(
      openTabs.map((tab) => tab.id).filter((id): id is number => typeof id === 'number'),
    );

    this.managedTabIds = new Set(storedIds.filter((id) => openIds.has(id)));
    this.initialized = true;
    await this.persistManagedTabsLocked();
  }

  private async assertCapacityLocked(requestedTabs: number): Promise<void> {
    const limit = await this.getLimit();
    if (this.managedTabIds.size + requestedTabs > limit) {
      throw new TabLimitReachedError(limit, this.managedTabIds.size);
    }
  }

  private async addManagedTabsLocked(tabIds: number[]): Promise<void> {
    this.managedTabIds = new Set([...this.managedTabIds, ...tabIds]);
    await this.persistManagedTabsLocked();
  }

  private async rollbackCreatedTabLocked(tabId: number, persistenceError: unknown): Promise<never> {
    try {
      await this.dependencies.tabs.remove(tabId);
      const nextIds = new Set(this.managedTabIds);
      nextIds.delete(tabId);
      this.managedTabIds = nextIds;
    } catch (cleanupError) {
      throw new Error(
        `${toErrorMessage(persistenceError)}; failed to close unpersisted tab: ${toErrorMessage(cleanupError)}`,
      );
    }
    throw persistenceError;
  }

  private async rollbackCreatedWindowLocked(
    windowId: number | undefined,
    tabIds: number[],
    persistenceError: unknown,
  ): Promise<never> {
    try {
      if (typeof windowId === 'number') {
        await this.dependencies.windows.remove(windowId);
      } else {
        for (const tabId of tabIds) await this.dependencies.tabs.remove(tabId);
      }
      const nextIds = new Set(this.managedTabIds);
      for (const tabId of tabIds) nextIds.delete(tabId);
      this.managedTabIds = nextIds;
    } catch (cleanupError) {
      throw new Error(
        `${toErrorMessage(persistenceError)}; failed to close unpersisted window: ${toErrorMessage(cleanupError)}`,
      );
    }
    throw persistenceError;
  }

  private async persistManagedTabsLocked(): Promise<void> {
    await this.dependencies.session.set({
      [MANAGED_TAB_IDS_STORAGE_KEY]: [...this.managedTabIds].sort((left, right) => left - right),
    });
  }

  private async withLock<T>(operation: () => Promise<T>): Promise<T> {
    const previous = this.operationQueue;
    let release!: () => void;
    this.operationQueue = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }
}

export function isValidTabLimit(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_MAX_CONCURRENT_TABS &&
    value <= MAX_MAX_CONCURRENT_TABS
  );
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
