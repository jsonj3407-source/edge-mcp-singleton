import { ManagedTabService } from './managed-tab-service';

const localStorage = chrome.storage.local;
const sessionStorage = chrome.storage.session ?? chrome.storage.local;

export const managedTabs = new ManagedTabService({
  local: localStorage,
  session: sessionStorage,
  tabs: {
    query: (queryInfo) => chrome.tabs.query(queryInfo),
    create: (createProperties) => chrome.tabs.create(createProperties),
    remove: (tabId) => chrome.tabs.remove(tabId),
  },
  windows: {
    get: (windowId, getInfo) => chrome.windows.get(windowId, getInfo),
    getAll: (getInfo) => chrome.windows.getAll(getInfo),
    getLastFocused: (getInfo) => chrome.windows.getLastFocused(getInfo),
    create: (createData) =>
      createData === undefined ? chrome.windows.create() : chrome.windows.create(createData),
    update: (windowId, updateInfo) => chrome.windows.update(windowId, updateInfo),
    remove: (windowId) => chrome.windows.remove(windowId),
  },
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void managedTabs.releaseTab(tabId).catch((error) => {
    console.error('Failed to release managed tab:', error);
  });
});

chrome.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
  void managedTabs.replaceTab(addedTabId, removedTabId).catch((error) => {
    console.error('Failed to persist managed tab replacement:', error);
  });
});

void managedTabs.initialize().catch((error) => {
  console.error('Failed to initialize managed tab policy:', error);
});
