export const DEFAULT_MAX_CONCURRENT_TABS = 8;
export const MIN_MAX_CONCURRENT_TABS = 1;
export const MAX_MAX_CONCURRENT_TABS = 50;

export const TAB_LIMIT_STORAGE_KEY = 'maxConcurrentTabs';
export const MANAGED_TAB_IDS_STORAGE_KEY = 'managedTabIds';
export const MANAGED_WINDOW_ID_STORAGE_KEY = 'managedWindowId';
export const FOCUS_POLICY_STORAGE_KEY = 'browserFocusPolicy';
export const WINDOW_POLICY_STORAGE_KEY = 'browserWindowPolicy';
export const USER_TAB_PROTECTION_STORAGE_KEY = 'protectUserTabs';

export const FOCUS_POLICIES = ['never', 'always', 'agent'] as const;
export type FocusPolicy = (typeof FOCUS_POLICIES)[number];
export const WINDOW_POLICIES = ['new', 'reuse'] as const;
export type WindowPolicy = (typeof WINDOW_POLICIES)[number];
export const DEFAULT_FOCUS_POLICY: FocusPolicy = 'never';
export const DEFAULT_WINDOW_POLICY: WindowPolicy = 'reuse';
export const DEFAULT_USER_TAB_PROTECTION = false;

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
  get(windowId: number, getInfo: chrome.windows.QueryOptions): Promise<chrome.windows.Window>;
  getAll(getInfo: chrome.windows.QueryOptions): Promise<chrome.windows.Window[]>;
  getLastFocused(getInfo: chrome.windows.QueryOptions): Promise<chrome.windows.Window>;
  create(createData?: chrome.windows.CreateData): Promise<chrome.windows.Window>;
  update(windowId: number, updateInfo: chrome.windows.UpdateInfo): Promise<chrome.windows.Window>;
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
  private managedWindowId: number | undefined;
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

  async getManagedTabCount(): Promise<number> {
    await this.initialize();
    return this.managedTabIds.size;
  }

  async getManagedWindowId(): Promise<number | undefined> {
    await this.initialize();
    return this.managedWindowId;
  }

  async isManagedTab(tabId: number): Promise<boolean> {
    await this.initialize();
    return this.managedTabIds.has(tabId);
  }

  async getUserTabProtection(): Promise<boolean> {
    const stored = await this.dependencies.local.get(USER_TAB_PROTECTION_STORAGE_KEY);
    return stored[USER_TAB_PROTECTION_STORAGE_KEY] === true;
  }

  async setUserTabProtection(enabled: boolean): Promise<void> {
    await this.dependencies.local.set({ [USER_TAB_PROTECTION_STORAGE_KEY]: enabled === true });
  }

  async setLimit(limit: number): Promise<void> {
    if (!isValidTabLimit(limit)) {
      throw new RangeError(
        `Tab limit must be an integer between ${MIN_MAX_CONCURRENT_TABS} and ${MAX_MAX_CONCURRENT_TABS}`,
      );
    }
    await this.dependencies.local.set({ [TAB_LIMIT_STORAGE_KEY]: limit });
  }

  async getFocusPolicy(): Promise<FocusPolicy> {
    const stored = await this.dependencies.local.get(FOCUS_POLICY_STORAGE_KEY);
    return isValidFocusPolicy(stored[FOCUS_POLICY_STORAGE_KEY])
      ? stored[FOCUS_POLICY_STORAGE_KEY]
      : DEFAULT_FOCUS_POLICY;
  }

  async setFocusPolicy(policy: FocusPolicy): Promise<void> {
    if (!isValidFocusPolicy(policy)) throw new RangeError(`Invalid focus policy: ${policy}`);
    await this.dependencies.local.set({ [FOCUS_POLICY_STORAGE_KEY]: policy });
  }

  async shouldActivate(requested: boolean): Promise<boolean> {
    const policy = await this.getFocusPolicy();
    return policy === 'always' || (policy === 'agent' && requested);
  }

  async getWindowPolicy(): Promise<WindowPolicy> {
    const stored = await this.dependencies.local.get(WINDOW_POLICY_STORAGE_KEY);
    return isValidWindowPolicy(stored[WINDOW_POLICY_STORAGE_KEY])
      ? stored[WINDOW_POLICY_STORAGE_KEY]
      : DEFAULT_WINDOW_POLICY;
  }

  async setWindowPolicy(policy: WindowPolicy): Promise<void> {
    if (!isValidWindowPolicy(policy)) throw new RangeError(`Invalid window policy: ${policy}`);
    await this.dependencies.local.set({ [WINDOW_POLICY_STORAGE_KEY]: policy });
  }

  async createTab(createProperties: chrome.tabs.CreateProperties): Promise<chrome.tabs.Tab> {
    if ((await this.getWindowPolicy()) === 'new') {
      const window = await this.createWindow({
        url: createProperties.url,
        focused: createProperties.active === true,
      });
      const tab = window.tabs?.[0];
      if (!tab?.id) throw new Error('Managed browser window did not return its new tab');
      return tab;
    }

    return this.withLock(async () => {
      await this.initializeLocked();
      await this.assertCapacityLocked(1);

      let targetWindowId = createProperties.windowId;
      if (typeof targetWindowId !== 'number') {
        const targetWindow = await this.dependencies.windows.getLastFocused({ populate: false });
        targetWindowId = targetWindow.id;
        if (targetWindowId === this.managedWindowId) {
          const userWindows = await this.dependencies.windows.getAll({ populate: false });
          targetWindowId = userWindows.find((window) => window.id !== this.managedWindowId)?.id;
        }
      } else if (targetWindowId === this.managedWindowId) {
        throw new Error('USER_WINDOW_REQUIRED: the selected window is the agent-managed window');
      }
      if (typeof targetWindowId !== 'number') {
        throw new Error(
          'EXISTING_WINDOW_REQUIRED: open a browser window before the agent creates a tab',
        );
      }

      const tab = await this.dependencies.tabs.create({
        ...createProperties,
        windowId: targetWindowId,
        active: await this.shouldActivate(createProperties.active === true),
      });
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
    if ((await this.getWindowPolicy()) === 'reuse') {
      const urls = normalizeWindowUrls(createData?.url);
      const createdTabs: chrome.tabs.Tab[] = [];
      for (const url of urls) {
        createdTabs.push(
          await this.createTab({
            url,
            active: createData?.focused === true,
          }),
        );
      }
      const windowId = createdTabs[0]?.windowId;
      if (typeof windowId !== 'number') {
        throw new Error(
          'EXISTING_WINDOW_REQUIRED: open a browser window before the agent creates a tab',
        );
      }
      const existingWindow = await this.dependencies.windows.get(windowId, { populate: false });
      return { ...existingWindow, tabs: createdTabs };
    }

    return this.withLock(async () => {
      await this.initializeLocked();
      const urls = normalizeWindowUrls(createData?.url);
      const requestedTabs = urls.length;
      await this.assertCapacityLocked(requestedTabs);
      const focusPolicy = await this.getFocusPolicy();
      const shouldFocus =
        focusPolicy === 'always' || (focusPolicy === 'agent' && createData?.focused === true);

      if (typeof this.managedWindowId === 'number') {
        let managedWindow: chrome.windows.Window | undefined;
        try {
          managedWindow = await this.dependencies.windows.get(this.managedWindowId, {
            populate: false,
          });
        } catch {
          this.managedWindowId = undefined;
          await this.persistManagedStateLocked();
        }

        if (managedWindow?.id !== undefined) {
          const createdTabs: chrome.tabs.Tab[] = [];
          try {
            for (const url of urls) {
              const tab = await this.dependencies.tabs.create({
                url,
                windowId: managedWindow.id,
                active: shouldFocus,
              });
              if (typeof tab.id !== 'number') {
                throw new Error('Browser created a tab without an id');
              }
              createdTabs.push(tab);
            }
            if (shouldFocus) {
              await this.dependencies.windows.update(managedWindow.id, { focused: true });
            }
            await this.addManagedTabsLocked(createdTabs.map((tab) => tab.id!));
            return { ...managedWindow, tabs: createdTabs };
          } catch (error) {
            for (const tab of createdTabs) {
              if (typeof tab.id === 'number') await this.dependencies.tabs.remove(tab.id);
            }
            throw error;
          }
        }
      }

      const window = await this.dependencies.windows.create({
        ...createData,
        url: Array.isArray(createData?.url) ? urls : urls[0],
        focused: shouldFocus,
      });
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
        this.managedWindowId = window.id;
        await this.addManagedTabsLocked(tabIds);
      } catch (error) {
        this.managedWindowId = undefined;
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
      if (this.managedTabIds.size === 0) this.managedWindowId = undefined;
      await this.persistManagedStateLocked();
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
      await this.persistManagedStateLocked();
    });
  }

  private async initializeLocked(): Promise<void> {
    if (this.initialized) return;

    const [stored, openTabs] = await Promise.all([
      this.dependencies.session.get([MANAGED_TAB_IDS_STORAGE_KEY, MANAGED_WINDOW_ID_STORAGE_KEY]),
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
    const storedWindowId = stored[MANAGED_WINDOW_ID_STORAGE_KEY];
    const openWindowIds = new Set(
      openTabs.map((tab) => tab.windowId).filter((id): id is number => typeof id === 'number'),
    );
    this.managedWindowId =
      typeof storedWindowId === 'number' && openWindowIds.has(storedWindowId)
        ? storedWindowId
        : undefined;
    this.initialized = true;
    await this.persistManagedStateLocked();
  }

  private async assertCapacityLocked(requestedTabs: number): Promise<void> {
    const limit = await this.getLimit();
    if (this.managedTabIds.size + requestedTabs > limit) {
      throw new TabLimitReachedError(limit, this.managedTabIds.size);
    }
  }

  private async addManagedTabsLocked(tabIds: number[]): Promise<void> {
    this.managedTabIds = new Set([...this.managedTabIds, ...tabIds]);
    await this.persistManagedStateLocked();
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

  private async persistManagedStateLocked(): Promise<void> {
    await this.dependencies.session.set({
      [MANAGED_TAB_IDS_STORAGE_KEY]: [...this.managedTabIds].sort((left, right) => left - right),
      [MANAGED_WINDOW_ID_STORAGE_KEY]: this.managedWindowId,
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

function normalizeWindowUrls(url: chrome.windows.CreateData['url']): string[] {
  if (Array.isArray(url)) {
    const urls = url.filter((value): value is string => typeof value === 'string');
    return urls.length > 0 ? urls : ['about:blank'];
  }
  return typeof url === 'string' ? [url] : ['about:blank'];
}

export function isValidTabLimit(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_MAX_CONCURRENT_TABS &&
    value <= MAX_MAX_CONCURRENT_TABS
  );
}

export function isValidFocusPolicy(value: unknown): value is FocusPolicy {
  return typeof value === 'string' && (FOCUS_POLICIES as readonly string[]).includes(value);
}

export function isValidWindowPolicy(value: unknown): value is WindowPolicy {
  return typeof value === 'string' && (WINDOW_POLICIES as readonly string[]).includes(value);
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
