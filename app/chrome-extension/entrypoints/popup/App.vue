<template>
  <div class="popup-container ui-theme" :data-ui-theme="uiTheme">
    <!-- 首页 -->
    <div v-show="currentView === 'home'" class="home-view">
      <div class="header">
        <div class="header-content">
          <div class="brand-lockup">
            <BrandMark class="brand-lockup__mark" />
            <div class="brand-lockup__copy">
              <h1 class="header-title">Edge MCP</h1>
              <p>Browser automation bridge</p>
            </div>
          </div>
          <span class="header-port">127.0.0.1:{{ nativeServerPort }}</span>
        </div>
      </div>
      <div class="content">
        <!-- 服务配置卡片 -->
        <div class="section service-overview">
          <h2 class="section-title">{{ getMessage('nativeServerConfigLabel') }}</h2>
          <div class="config-card">
            <div class="status-section">
              <div class="status-header">
                <p class="status-label">{{ getMessage('runningStatusLabel') }}</p>
                <button
                  class="refresh-status-button"
                  @click="refreshServerStatus"
                  :title="getMessage('refreshStatusButton')"
                  :aria-label="getMessage('refreshStatusButton')"
                >
                  <RefreshIcon className="icon-small" />
                </button>
              </div>
              <div class="status-info" role="status" aria-live="polite">
                <span :class="['status-dot', getStatusClass()]"></span>
                <span class="status-text">{{ getStatusText() }}</span>
              </div>
              <div v-if="serverStatus.lastUpdated" class="status-timestamp">
                {{ getMessage('lastUpdatedLabel') }}
                {{ new Date(serverStatus.lastUpdated).toLocaleTimeString() }}
              </div>
            </div>

            <div v-if="showMcpConfig" class="mcp-config-section">
              <div class="mcp-config-header">
                <p class="mcp-config-label">{{ getMessage('mcpServerConfigLabel') }}</p>
                <button class="copy-config-button" @click="copyMcpConfig">
                  {{ copyButtonText }}
                </button>
              </div>
              <div class="mcp-config-content">
                <pre class="mcp-config-json">{{ mcpConfigJson }}</pre>
              </div>
            </div>
            <div class="settings-grid">
              <div class="port-section">
                <label for="port" class="port-label">{{ getMessage('connectionPortLabel') }}</label>
                <input
                  type="number"
                  id="port"
                  min="1"
                  max="65535"
                  :value="nativeServerPort"
                  @change="updatePort"
                  class="port-input"
                />
              </div>
              <div class="port-section">
                <label for="max-concurrent-tabs" class="port-label">
                  {{ getMessage('maxConcurrentTabsLabel') }}
                </label>
                <input
                  type="number"
                  id="max-concurrent-tabs"
                  :min="MIN_MAX_CONCURRENT_TABS"
                  :max="MAX_MAX_CONCURRENT_TABS"
                  :value="maxConcurrentTabs"
                  @change="updateMaxConcurrentTabs"
                  class="port-input"
                />
              </div>
              <div class="port-section">
                <label for="focus-policy" class="port-label">{{
                  getMessage('focusPolicyLabel')
                }}</label>
                <select
                  id="focus-policy"
                  class="port-input"
                  :value="focusPolicy"
                  @change="updateFocusPolicy"
                >
                  <option value="never">{{ getMessage('focusPolicyNever') }}</option>
                  <option value="always">{{ getMessage('focusPolicyAlways') }}</option>
                  <option value="agent">{{ getMessage('focusPolicyAgent') }}</option>
                </select>
              </div>
              <div class="port-section">
                <label for="window-policy" class="port-label">{{
                  getMessage('windowPolicyLabel')
                }}</label>
                <select
                  id="window-policy"
                  class="port-input"
                  :value="windowPolicy"
                  @change="updateWindowPolicy"
                >
                  <option value="reuse">{{ getMessage('windowPolicyReuse') }}</option>
                  <option value="new">{{ getMessage('windowPolicyNew') }}</option>
                </select>
              </div>
              <div class="port-section">
                <label class="port-label">
                  <input
                    type="checkbox"
                    :checked="protectUserTabs"
                    @change="updateUserTabProtection"
                  />
                  {{ getMessage('protectUserTabsLabel') }}
                </label>
              </div>
            </div>
            <p v-if="tabLimitError" class="config-error">{{ tabLimitError }}</p>

            <button class="connect-button" :disabled="isConnecting" @click="testNativeConnection">
              <BoltIcon />
              <span>{{
                isConnecting
                  ? getMessage('connectingStatus')
                  : nativeConnectionStatus === 'connected'
                    ? getMessage('disconnectButton')
                    : getMessage('connectButton')
              }}</span>
            </button>
          </div>
        </div>

        <!-- 快捷工具卡片 -->
        <div class="section">
          <h2 class="section-title">快捷工具</h2>
          <div class="rr-icon-buttons quick-action-grid">
            <button
              class="rr-icon-btn rr-icon-btn-record rr-icon-btn-coming-soon has-tooltip"
              disabled
              aria-label="录制功能开发中"
              title="录制功能开发中"
            >
              <RecordIcon :recording="false" />
              <span>录制</span>
            </button>
            <button
              class="rr-icon-btn rr-icon-btn-stop rr-icon-btn-coming-soon has-tooltip"
              disabled
              aria-label="停止录制功能开发中"
              title="停止录制功能开发中"
            >
              <StopIcon />
              <span>停止</span>
            </button>
            <button
              class="rr-icon-btn rr-icon-btn-edit has-tooltip"
              @click="toggleWebEditor"
              data-tooltip="开启页面编辑模式"
              aria-label="开启页面编辑模式"
            >
              <EditIcon />
              <span>页面编辑</span>
            </button>
            <button
              class="rr-icon-btn rr-icon-btn-marker has-tooltip"
              @click="toggleElementMarker"
              data-tooltip="开启元素标注"
              aria-label="开启元素标注"
            >
              <MarkerIcon />
              <span>元素标注</span>
            </button>
          </div>
        </div>

        <!-- 管理入口卡片 -->
        <div class="section">
          <h2 class="section-title">管理入口</h2>
          <div class="entry-card">
            <button class="entry-item" @click="openWorkflowSidepanel">
              <div class="entry-icon workflow">
                <WorkflowIcon />
              </div>
              <div class="entry-content">
                <span class="entry-title">工作流管理</span>
                <span class="entry-desc">录制与回放自动化流程</span>
              </div>
              <i-lucide-chevron-right class="entry-arrow" aria-hidden="true" />
            </button>
            <button class="entry-item" @click="openElementMarkerSidepanel">
              <div class="entry-icon marker">
                <MarkerIcon />
              </div>
              <div class="entry-content">
                <span class="entry-title">元素标注管理</span>
                <span class="entry-desc">管理页面元素标注</span>
              </div>
              <i-lucide-chevron-right class="entry-arrow" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div class="footer">
        <div class="footer-links">
          <button class="footer-link" @click="openWelcomePage" title="View installation guide">
            <i-lucide-circle-help aria-hidden="true" />
            安装指南
          </button>
          <button class="footer-link" @click="openTroubleshooting" title="Troubleshooting">
            <i-lucide-book-open aria-hidden="true" />
            故障排查
          </button>
        </div>
        <p class="footer-text">Edge MCP Bridge · {{ extensionVersion }}</p>
      </div>
    </div>

    <!-- 侧边栏承担工作流管理；编辑器在独立窗口中打开 -->

    <!-- Coming Soon Toast -->
    <Transition name="toast">
      <div v-if="comingSoonToast.show" class="coming-soon-toast">
        <i-lucide-clock class="toast-icon" aria-hidden="true" />
        <span>{{ comingSoonToast.feature }} 功能开发中，敬请期待</span>
      </div>
    </Transition>
  </div>
</template>

<script lang="ts" setup>
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { BACKGROUND_MESSAGE_TYPES } from '@/common/message-types';
import { LINKS } from '@/common/constants';
import {
  DEFAULT_MAX_CONCURRENT_TABS,
  DEFAULT_FOCUS_POLICY,
  DEFAULT_WINDOW_POLICY,
  FOCUS_POLICY_STORAGE_KEY,
  WINDOW_POLICY_STORAGE_KEY,
  USER_TAB_PROTECTION_STORAGE_KEY,
  DEFAULT_USER_TAB_PROTECTION,
  MAX_MAX_CONCURRENT_TABS,
  MIN_MAX_CONCURRENT_TABS,
  TAB_LIMIT_STORAGE_KEY,
  isValidTabLimit,
  isValidFocusPolicy,
  isValidWindowPolicy,
  type FocusPolicy,
  type WindowPolicy,
} from '@/entrypoints/background/tab-policy/managed-tab-service';
import { getMessage } from '@/utils/i18n';
import { useUiTheme, type UiThemeId } from '../sidepanel/composables/useUiTheme';
import BrandMark from '../shared/components/BrandMark.vue';
import { formatExtensionVersion } from './extension-version';
import { createMcpConfigJson, detectMcpCommandPlatform } from './mcp-config';

import {
  BoltIcon,
  RecordIcon,
  StopIcon,
  WorkflowIcon,
  RefreshIcon,
  EditIcon,
  MarkerIcon,
} from './components/icons';

// UI theme - 从preload中获取，保持与sidepanel一致
const { theme: uiTheme, initTheme } = useUiTheme();

const currentView = ref<'home'>('home');

// Coming Soon Toast
const comingSoonToast = ref<{ show: boolean; feature: string }>({ show: false, feature: '' });

function showComingSoonToast(feature: string) {
  comingSoonToast.value = { show: true, feature };
  setTimeout(() => {
    comingSoonToast.value = { show: false, feature: '' };
  }, 2000);
}

// Record & Replay state
const rrRecording = ref(false);
const rrFlows = ref<
  Array<{ id: string; name: string; description?: string; meta?: any; variables?: any[] }>
>([]);
const rrOnlyBound = ref(false);
const rrSearch = ref('');
const currentTabUrl = ref<string>('');
const filteredRrFlows = computed(() => {
  const base = rrOnlyBound.value ? rrFlows.value.filter(isFlowBoundToCurrent) : rrFlows.value;
  const q = rrSearch.value.trim().toLowerCase();
  if (!q) return base;
  return base.filter((f: any) => {
    const name = String(f.name || '').toLowerCase();
    const domain = String(f?.meta?.domain || '').toLowerCase();
    const tags = ((f?.meta?.tags || []) as any[]).join(',').toLowerCase();
    return name.includes(q) || domain.includes(q) || tags.includes(q);
  });
});

// Flow editor在独立窗口中打开；在popup不再展示繁杂列表

const loadFlows = async () => {
  try {
    const res = await chrome.runtime.sendMessage({ type: BACKGROUND_MESSAGE_TYPES.RR_LIST_FLOWS });
    if (res && res.success) rrFlows.value = res.flows || [];
  } catch (e) {
    /* ignore */
  }
};

function isFlowBoundToCurrent(flow: any) {
  try {
    const bindings = flow?.meta?.bindings || [];
    if (!bindings.length) return false;
    if (!currentTabUrl.value) return true;
    const url = new URL(currentTabUrl.value);
    return bindings.some((b: any) => {
      if (b.type === 'domain') return url.hostname.includes(b.value);
      if (b.type === 'path') return url.pathname.startsWith(b.value);
      if (b.type === 'url') return (url.href || '').startsWith(b.value);
      return false;
    });
  } catch {
    return false;
  }
}

// 运行记录与覆盖项在侧边栏页面查看
const startRecording = async () => {
  // TODO: 录制回放功能开发中，暂时拦截
  showComingSoonToast('录制回放');
  return;
  // if (rrRecording.value) return;
  // try {
  //   const res = await chrome.runtime.sendMessage({
  //     type: BACKGROUND_MESSAGE_TYPES.RR_START_RECORDING,
  //     meta: { name: '新录制' },
  //   });
  //   rrRecording.value = !!(res && res.success);
  // } catch (e) {
  //   console.error('开始录制失败:', e);
  //   rrRecording.value = false;
  // }
};

const stopRecording = async () => {
  // TODO: 录制回放功能开发中，暂时拦截
  showComingSoonToast('录制回放');
  return;
  // if (!rrRecording.value) return;
  // try {
  //   const res = await chrome.runtime.sendMessage({
  //     type: BACKGROUND_MESSAGE_TYPES.RR_STOP_RECORDING,
  //   });
  //   rrRecording.value = false;
  //   if (res && res.success) await loadFlows();
  // } catch (e) {
  //   console.error('停止录制失败:', e);
  //   rrRecording.value = false;
  // }
};

const runFlow = async (flowId: string) => {
  try {
    // load flow to get runOptions
    let flow: any = null;
    try {
      const getRes = await chrome.runtime.sendMessage({
        type: BACKGROUND_MESSAGE_TYPES.RR_GET_FLOW,
        flowId,
      });
      if (getRes && getRes.success) flow = getRes.flow;
    } catch {}
    const runOptions = (flow && flow.meta && flow.meta.runOptions) || {};
    // No per-run overrides in popup; sidepanel/editor manage advanced options
    const ov: any = {};
    const res = await chrome.runtime.sendMessage({
      type: BACKGROUND_MESSAGE_TYPES.RR_RUN_FLOW,
      flowId,
      options: { ...runOptions, ...ov, returnLogs: true },
    });
    if (!(res && res.success)) {
      console.warn('回放失败');
      return;
    }
    // If failed, open builder and focus the failed node
    try {
      const result = res.result;
      if (result && result.success === false) {
        const logs = result.logs || [];
        const failed = logs.find((l: any) => l.status === 'failed');
        if (failed && failed.stepId) {
          // 打开独立编辑窗口并定位失败节点
          if (flow) openBuilderWindow(flow.id, String(failed.stepId));
        }
      } else if (result && result.success === true) {
        // If run succeeded but selector fallback was used, suggest updating priorities
        const logs = result.logs || [];
        const fb = logs.find((l: any) => l.fallbackUsed && l.fallbackTo);
        if (fb && flow) openBuilderWindow(flow.id, String(fb.stepId || ''));
      }
    } catch {}
  } catch (e) {
    console.error('回放失败:', e);
  }
};

// 旧的“克隆/发布/定时/覆盖项”在侧边栏或编辑器中处理

const nativeConnectionStatus = ref<'unknown' | 'connected' | 'disconnected'>('unknown');
const isConnecting = ref(false);
const nativeServerPort = ref<number>(12306);
const maxConcurrentTabs = ref(DEFAULT_MAX_CONCURRENT_TABS);
const focusPolicy = ref<FocusPolicy>(DEFAULT_FOCUS_POLICY);
const windowPolicy = ref<WindowPolicy>(DEFAULT_WINDOW_POLICY);
const protectUserTabs = ref(DEFAULT_USER_TAB_PROTECTION);
const tabLimitError = ref('');
const extensionManifestVersion = chrome.runtime.getManifest().version;
const extensionVersion = formatExtensionVersion(extensionManifestVersion);

const serverStatus = ref<{
  isRunning: boolean;
  port?: number;
  lastUpdated: number;
}>({
  isRunning: false,
  lastUpdated: Date.now(),
});

const showMcpConfig = computed(() => {
  return nativeConnectionStatus.value === 'connected' && serverStatus.value.isRunning;
});

const copyButtonText = ref(getMessage('copyConfigButton'));

const mcpConfigJson = computed(() => {
  const port = serverStatus.value.port || nativeServerPort.value;
  return createMcpConfigJson(
    port,
    detectMcpCommandPlatform(navigator.userAgent),
    extensionManifestVersion,
  );
});

const getStatusClass = () => {
  if (nativeConnectionStatus.value === 'connected') {
    if (serverStatus.value.isRunning) {
      return 'bg-emerald-500';
    } else {
      return 'bg-yellow-500';
    }
  } else if (nativeConnectionStatus.value === 'disconnected') {
    return 'bg-red-500';
  } else {
    return 'bg-gray-500';
  }
};

// Open sidepanel and close popup
async function openSidepanelAndClose(tab: string) {
  try {
    const current = await chrome.windows.getCurrent();
    if ((chrome.sidePanel as any)?.setOptions) {
      await (chrome.sidePanel as any).setOptions({
        path: `sidepanel.html?tab=${tab}`,
        enabled: true,
      });
    }
    if (chrome.sidePanel && (chrome.sidePanel as any).open) {
      await (chrome.sidePanel as any).open({ windowId: current.id! });
    }
    // Close popup after opening sidepanel
    window.close();
  } catch (e) {
    console.warn(`Failed to open sidepanel (${tab}):`, e);
  }
}

// Open sidepanel from popup for workflow management
function openWorkflowSidepanel() {
  openSidepanelAndClose('workflows');
}

// Open sidepanel for element marker management
function openElementMarkerSidepanel() {
  openSidepanelAndClose('element-markers');
}

async function toggleWebEditor() {
  try {
    await chrome.runtime.sendMessage({ type: BACKGROUND_MESSAGE_TYPES.WEB_EDITOR_TOGGLE });
  } catch (error) {
    console.warn('切换网页编辑模式失败:', error);
  }
}

async function toggleElementMarker() {
  try {
    // 获取当前活动tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      console.warn('无法获取当前tab');
      return;
    }

    // 向background发送消息，启动元素标注
    await chrome.runtime.sendMessage({
      type: BACKGROUND_MESSAGE_TYPES.ELEMENT_MARKER_START,
      tabId: tab.id,
    });
  } catch (error) {
    console.warn('开启元素标注失败:', error);
  }
}

async function openWelcomePage() {
  try {
    await chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
  } catch {
    // ignore
  }
}

async function openTroubleshooting() {
  try {
    await chrome.tabs.create({ url: LINKS.TROUBLESHOOTING });
  } catch {
    // ignore
  }
}

function openBuilderWindow(flowId?: string, focusNodeId?: string) {
  const url = new URL(chrome.runtime.getURL('builder.html'));
  if (flowId) url.searchParams.set('flowId', flowId);
  if (focusNodeId) url.searchParams.set('focus', focusNodeId);
  chrome.windows.create({ url: url.toString(), type: 'popup', width: 1280, height: 800 });
}

const getStatusText = () => {
  if (nativeConnectionStatus.value === 'connected') {
    if (serverStatus.value.isRunning) {
      return getMessage('serviceRunningStatus', [
        (serverStatus.value.port || 'Unknown').toString(),
      ]);
    } else {
      return getMessage('connectedServiceNotStartedStatus');
    }
  } else if (nativeConnectionStatus.value === 'disconnected') {
    return getMessage('serviceNotConnectedStatus');
  } else {
    return getMessage('detectingStatus');
  }
};

const updatePort = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const newPort = Number(target.value);
  nativeServerPort.value = newPort;

  await savePortPreference(newPort);
};

const updateMaxConcurrentTabs = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const value = Number(target.value);
  if (!isValidTabLimit(value)) {
    tabLimitError.value = getMessage('maxConcurrentTabsValidationError');
    target.value = String(maxConcurrentTabs.value);
    return;
  }

  tabLimitError.value = '';
  try {
    await chrome.storage.local.set({ [TAB_LIMIT_STORAGE_KEY]: value });
    maxConcurrentTabs.value = value;
  } catch (error) {
    console.error('Failed to save managed tab limit:', error);
    target.value = String(maxConcurrentTabs.value);
    tabLimitError.value = getMessage('maxConcurrentTabsSaveError');
  }
};

const updateFocusPolicy = async (event: Event) => {
  const value = (event.target as HTMLSelectElement).value;
  if (!isValidFocusPolicy(value)) return;
  focusPolicy.value = value;
  await chrome.storage.local.set({ [FOCUS_POLICY_STORAGE_KEY]: value });
};

const updateWindowPolicy = async (event: Event) => {
  const value = (event.target as HTMLSelectElement).value;
  if (!isValidWindowPolicy(value)) return;
  windowPolicy.value = value;
  await chrome.storage.local.set({ [WINDOW_POLICY_STORAGE_KEY]: value });
};

const updateUserTabProtection = async (event: Event) => {
  protectUserTabs.value = (event.target as HTMLInputElement).checked;
  await chrome.storage.local.set({ [USER_TAB_PROTECTION_STORAGE_KEY]: protectUserTabs.value });
};

const checkNativeConnection = async () => {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'ping_native' });
    nativeConnectionStatus.value = response?.connected ? 'connected' : 'disconnected';
  } catch (error) {
    console.error('检测 Native 连接状态失败:', error);
    nativeConnectionStatus.value = 'disconnected';
  }
};

const checkServerStatus = async () => {
  try {
    const response = await chrome.runtime.sendMessage({
      type: BACKGROUND_MESSAGE_TYPES.GET_SERVER_STATUS,
    });
    if (response?.success && response.serverStatus) {
      serverStatus.value = response.serverStatus;
    }

    if (response?.connected !== undefined) {
      nativeConnectionStatus.value = response.connected ? 'connected' : 'disconnected';
    }
  } catch (error) {
    console.error('检测服务器状态失败:', error);
  }
};

const refreshServerStatus = async () => {
  try {
    const response = await chrome.runtime.sendMessage({
      type: BACKGROUND_MESSAGE_TYPES.REFRESH_SERVER_STATUS,
    });
    if (response?.success && response.serverStatus) {
      serverStatus.value = response.serverStatus;
    }

    if (response?.connected !== undefined) {
      nativeConnectionStatus.value = response.connected ? 'connected' : 'disconnected';
    }
  } catch (error) {
    console.error('刷新服务器状态失败:', error);
  }
};

const copyMcpConfig = async () => {
  try {
    await navigator.clipboard.writeText(mcpConfigJson.value);
    copyButtonText.value = '✅' + getMessage('configCopiedNotification');

    setTimeout(() => {
      copyButtonText.value = getMessage('copyConfigButton');
    }, 2000);
  } catch (error) {
    console.error('复制配置失败:', error);
    copyButtonText.value = '❌' + getMessage('networkErrorMessage');

    setTimeout(() => {
      copyButtonText.value = getMessage('copyConfigButton');
    }, 2000);
  }
};

const testNativeConnection = async () => {
  if (isConnecting.value) return;
  isConnecting.value = true;
  try {
    if (nativeConnectionStatus.value === 'connected') {
      await chrome.runtime.sendMessage({ type: 'disconnect_native' });
      nativeConnectionStatus.value = 'disconnected';
    } else {
      console.log(`尝试连接到端口: ${nativeServerPort.value}`);
      const response = await chrome.runtime.sendMessage({
        type: 'connectNative',
        port: nativeServerPort.value,
      });
      if (response && response.success) {
        nativeConnectionStatus.value = 'connected';
        console.log('连接成功:', response);
        await savePortPreference(nativeServerPort.value);
      } else {
        nativeConnectionStatus.value = 'disconnected';
        console.error('连接失败:', response);
      }
    }
  } catch (error) {
    console.error('测试连接失败:', error);
    nativeConnectionStatus.value = 'disconnected';
  } finally {
    isConnecting.value = false;
  }
};

const savePortPreference = async (port: number) => {
  try {
    await chrome.storage.local.set({ nativeServerPort: port });
    console.log(`端口偏好已保存: ${port}`);
  } catch (error) {
    console.error('保存端口偏好失败:', error);
  }
};

const loadPortPreference = async () => {
  try {
    const result = await chrome.storage.local.get(['nativeServerPort']);
    if (result.nativeServerPort) {
      nativeServerPort.value = result.nativeServerPort;
      console.log(`端口偏好已加载: ${result.nativeServerPort}`);
    }
  } catch (error) {
    console.error('加载端口偏好失败:', error);
  }
};

const loadMaxConcurrentTabs = async () => {
  try {
    const result = await chrome.storage.local.get([TAB_LIMIT_STORAGE_KEY]);
    const stored = result[TAB_LIMIT_STORAGE_KEY];
    maxConcurrentTabs.value = isValidTabLimit(stored) ? stored : DEFAULT_MAX_CONCURRENT_TABS;
  } catch (error) {
    console.error('Failed to load managed tab limit:', error);
    maxConcurrentTabs.value = DEFAULT_MAX_CONCURRENT_TABS;
  }
};

const loadBrowserPolicies = async () => {
  try {
    const result = await chrome.storage.local.get([
      FOCUS_POLICY_STORAGE_KEY,
      WINDOW_POLICY_STORAGE_KEY,
      USER_TAB_PROTECTION_STORAGE_KEY,
    ]);
    if (isValidFocusPolicy(result[FOCUS_POLICY_STORAGE_KEY])) {
      focusPolicy.value = result[FOCUS_POLICY_STORAGE_KEY];
    }
    if (isValidWindowPolicy(result[WINDOW_POLICY_STORAGE_KEY])) {
      windowPolicy.value = result[WINDOW_POLICY_STORAGE_KEY];
    }
    protectUserTabs.value = result[USER_TAB_PROTECTION_STORAGE_KEY] === true;
  } catch (error) {
    console.error('Failed to load browser policies:', error);
  }
};

const setupServerStatusListener = () => {
  const onMessage = (message: { type?: string; payload?: unknown }) => {
    // Server status changes
    if (message.type === BACKGROUND_MESSAGE_TYPES.SERVER_STATUS_CHANGED && message.payload) {
      serverStatus.value = message.payload as any;
      console.log('Server status updated:', message.payload);
    }
    // Flows changed - refresh list (IndexedDB-based notification)
    if (message.type === BACKGROUND_MESSAGE_TYPES.RR_FLOWS_CHANGED) {
      loadFlows();
    }
  };
  chrome.runtime.onMessage.addListener(onMessage);
  // Store reference for cleanup
  (window as any).__rr_popup_onMessage = onMessage;
};

onMounted(async () => {
  // 初始化主题
  await initTheme();
  await loadPortPreference();
  await loadMaxConcurrentTabs();
  await loadBrowserPolicies();
  await checkNativeConnection();
  await checkServerStatus();
  await loadFlows();
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTabUrl.value = tab?.url || '';
  } catch {}

  setupServerStatusListener();
  // Auto-refresh workflows list when storage rr_flows changes
  try {
    const onChanged = (changes: any, area: string) => {
      try {
        if (area !== 'local') return;
        if (Object.prototype.hasOwnProperty.call(changes || {}, 'rr_flows')) loadFlows();
      } catch {}
    };
    chrome.storage.onChanged.addListener(onChanged);
    (window as any).__rr_popup_onChanged = onChanged;
  } catch {}
});

onUnmounted(() => {
  // Clean up runtime message listener
  try {
    const msgFn = (window as any).__rr_popup_onMessage;
    if (msgFn && chrome?.runtime?.onMessage?.removeListener) {
      chrome.runtime.onMessage.removeListener(msgFn);
    }
  } catch {}
  // Clean up storage change listener (legacy fallback)
  try {
    const fn = (window as any).__rr_popup_onChanged;
    if (fn && chrome?.storage?.onChanged?.removeListener) {
      chrome.storage.onChanged.removeListener(fn);
    }
  } catch {}
});
</script>

<style scoped>
.popup-container {
  background: #f1f5f9;
  border-radius: 24px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.header {
  flex-shrink: 0;
  padding-left: 20px;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-title {
  font-size: 24px;
  font-weight: 700;
  color: #1e293b;
  margin: 0;
}

.settings-button {
  padding: 8px;
  border-radius: 50%;
  color: #64748b;
  background: none;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
}

.settings-button:hover {
  background: #e2e8f0;
  color: #1e293b;
}

.content {
  flex-grow: 1;
  padding: 8px 24px;
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.content::-webkit-scrollbar {
  display: none;
}
.status-card {
  background: white;
  border-radius: 16px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  padding: 20px;
  margin-bottom: 20px;
}

.status-label {
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
  margin-bottom: 8px;
}

.status-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-dot {
  height: 8px;
  width: 8px;
  border-radius: 50%;
}

.status-dot.bg-emerald-500 {
  background-color: #10b981;
}

.status-dot.bg-red-500 {
  background-color: #ef4444;
}

.status-dot.bg-yellow-500 {
  background-color: #eab308;
}

.status-dot.bg-gray-500 {
  background-color: #6b7280;
}

.status-text {
  font-size: 16px;
  font-weight: 600;
  color: #1e293b;
}

.model-label {
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
  margin-bottom: 4px;
}

.model-name {
  font-weight: 600;
  color: #7c3aed;
}

.stats-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.stats-card {
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  padding: 16px;
}

.stats-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.stats-label {
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
}

.stats-icon {
  padding: 8px;
  border-radius: 8px;
}

.stats-icon.violet {
  background: #ede9fe;
  color: #7c3aed;
}

.stats-icon.teal {
  background: #ccfbf1;
  color: #0d9488;
}

.stats-icon.blue {
  background: #dbeafe;
  color: #2563eb;
}

.stats-icon.green {
  background: #dcfce7;
  color: #16a34a;
}

.stats-value {
  font-size: 30px;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
}

.section {
  margin-bottom: 24px;
}

.secondary-button {
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #cbd5e1;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}

.secondary-button:hover:not(:disabled) {
  background: #e2e8f0;
  border-color: #94a3b8;
}

.secondary-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.primary-button {
  background: #3b82f6;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.primary-button:hover {
  background: #2563eb;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #374151;
  margin-bottom: 12px;
}
.current-model-card {
  background: linear-gradient(135deg, #faf5ff, #f3e8ff);
  border: 1px solid #e9d5ff;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 16px;
}

.current-model-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.current-model-label {
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
  margin: 0;
}

.current-model-badge {
  background: #8b5cf6;
  color: white;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 6px;
}

.current-model-name {
  font-size: 16px;
  font-weight: 700;
  color: #7c3aed;
  margin: 0;
}

.model-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.model-card {
  background: white;
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  border: 1px solid #e5e7eb;
  transition: all 0.2s ease;
}

.model-card:hover {
  border-color: #8b5cf6;
}

.model-card.selected {
  border: 2px solid #8b5cf6;
  background: #faf5ff;
}

.model-card.disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}

.model-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.model-info {
  flex: 1;
}

.model-name {
  font-weight: 600;
  color: #1e293b;
  margin: 0 0 4px 0;
}

.model-name.selected-text {
  color: #7c3aed;
}

.model-description {
  font-size: 14px;
  color: #64748b;
  margin: 0;
}

.check-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  background: #8b5cf6;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.model-tags {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
}
.model-tag {
  display: inline-flex;
  align-items: center;
  border-radius: 9999px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 500;
}

.model-tag.performance {
  background: #d1fae5;
  color: #065f46;
}

.model-tag.size {
  background: #ddd6fe;
  color: #5b21b6;
}

.model-tag.dimension {
  background: #e5e7eb;
  color: #4b5563;
}

.config-card {
  background: var(--ac-surface, white);
  border-radius: var(--ac-radius-card, 12px);
  box-shadow: var(--ac-shadow-card, 0 1px 3px rgba(0, 0, 0, 0.08));
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.primary-action-button {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: #8b5cf6;
  color: white;
  font-weight: 600;
  padding: 12px 16px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
}

.primary-action-button:hover:not(:disabled) {
  background: #7c3aed;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
}

.primary-action-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.status-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.refresh-status-button {
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 14px;
  color: #64748b;
  transition: all 0.2s ease;
}

.refresh-status-button:hover {
  background: #f1f5f9;
  color: #374151;
}

.status-timestamp {
  font-size: 12px;
  color: #9ca3af;
  margin-top: 4px;
}

.mcp-config-section {
  border-top: 1px solid #f1f5f9;
}

.mcp-config-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.mcp-config-label {
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
  margin: 0;
}

.copy-config-button {
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 14px;
  color: #64748b;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 4px;
}

.copy-config-button:hover {
  background: #f1f5f9;
  color: #374151;
}

.mcp-config-content {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 12px;
  overflow-x: auto;
}

.mcp-config-json {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 12px;
  line-height: 1.4;
  color: #374151;
  margin: 0;
  white-space: pre;
  overflow-x: auto;
}

.port-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.port-label {
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
}

.port-input {
  display: block;
  width: 100%;
  border-radius: 8px;
  border: 1px solid #d1d5db;
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  padding: 12px;
  font-size: 14px;
  background: #f8fafc;
}

.port-input:focus {
  outline: none;
  border-color: var(--ac-accent, #d97757);
  box-shadow: 0 0 0 3px var(--ac-accent-subtle, rgba(217, 119, 87, 0.12));
}

.config-error {
  margin: 0;
  color: #b42318;
  font-size: 12px;
}

.connect-button {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: var(--ac-accent, #d97757);
  color: var(--ac-accent-contrast, white);
  font-weight: 600;
  padding: 12px 16px;
  border-radius: var(--ac-radius-button, 8px);
  border: none;
  cursor: pointer;
  transition: all var(--ac-motion-fast, 120ms) ease;
  box-shadow: var(--ac-shadow-card, 0 1px 3px rgba(0, 0, 0, 0.08));
}

.connect-button:hover:not(:disabled) {
  background: var(--ac-accent-hover, #c4664a);
  box-shadow: var(--ac-shadow-float, 0 4px 20px -2px rgba(0, 0, 0, 0.05));
}

.connect-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.error-card {
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 16px;
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.error-content {
  flex: 1;
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.error-icon {
  font-size: 20px;
  flex-shrink: 0;
  margin-top: 2px;
}

.error-details {
  flex: 1;
}

.error-title {
  font-size: 14px;
  font-weight: 600;
  color: #dc2626;
  margin: 0 0 4px 0;
}

.error-message {
  font-size: 14px;
  color: #991b1b;
  margin: 0 0 8px 0;
  font-weight: 500;
}

.error-suggestion {
  font-size: 13px;
  color: #7f1d1d;
  margin: 0;
  line-height: 1.4;
}

.retry-button {
  display: flex;
  align-items: center;
  gap: 6px;
  background: #dc2626;
  color: white;
  font-weight: 600;
  padding: 8px 16px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
  font-size: 14px;
  flex-shrink: 0;
}

.retry-button:hover:not(:disabled) {
  background: #b91c1c;
}

.retry-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.danger-button {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: white;
  border: 1px solid #d1d5db;
  color: #374151;
  font-weight: 600;
  padding: 12px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  margin-top: 16px;
}

.danger-button:hover:not(:disabled) {
  border-color: #ef4444;
  color: #dc2626;
}

.danger-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Icon sizes - use :deep to apply to child components */
:deep(.icon-small) {
  width: 16px;
  height: 16px;
}

:deep(.icon-default) {
  width: 20px;
  height: 20px;
}

:deep(.icon-medium) {
  width: 24px;
  height: 24px;
}
.footer {
  padding: 16px;
  margin-top: auto;
}

.footer-links {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 16px;
  margin-bottom: 8px;
}

.footer-link {
  display: flex;
  align-items: center;
  gap: 4px;
  background: none;
  border: none;
  color: #64748b;
  font-size: 12px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 6px;
  transition: all 0.2s ease;
}

.footer-link:hover {
  color: #8b5cf6;
  background: #e2e8f0;
}

.footer-link svg {
  width: 14px;
  height: 14px;
}

.footer-text {
  text-align: center;
  font-size: 12px;
  color: #94a3b8;
  margin: 0;
}

@media (max-width: 320px) {
  .popup-container {
    width: 100%;
    height: 100vh;
    border-radius: 0;
  }

  .footer-links {
    gap: 8px;
  }

  .rr-grid {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .rr-controls {
    display: flex;
    gap: 8px;
  }
  .rr-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .rr-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 8px;
    border: 1px solid #eee;
    border-radius: 6px;
  }
  .rr-runoverrides {
    margin-top: 6px;
    border: 1px dashed #e5e7eb;
    border-radius: 8px;
    padding: 8px;
    background: #f9fafb;
  }
  .rr-meta {
    display: flex;
    flex-direction: column;
  }
  .rr-name {
    font-weight: 600;
  }
  .rr-desc {
    font-size: 12px;
    color: #666;
  }
  .empty {
    color: #888;
    font-size: 13px;
  }

  .header {
    padding: 24px 20px 12px;
  }

  .content {
    padding: 8px 20px;
  }

  .stats-grid {
    grid-template-columns: 1fr;
    gap: 8px;
  }

  .config-card {
    padding: 16px;
    gap: 12px;
  }

  .current-model-card {
    padding: 12px;
    margin-bottom: 12px;
  }

  .stats-card {
    padding: 12px;
  }

  .stats-value {
    font-size: 24px;
  }
}

/* 快捷工具icon按钮样式 */
.rr-icon-buttons {
  display: flex;
  gap: 12px;
  justify-content: flex-start;
  padding: 16px;
  background: var(--ac-surface, white);
  border-radius: var(--ac-radius-card, 12px);
  box-shadow: var(--ac-shadow-card, 0 1px 3px rgba(0, 0, 0, 0.08));
}

.rr-icon-btn {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--ac-surface-muted, #f2f0eb);
  border: none;
  border-radius: var(--ac-radius-button, 8px);
  color: var(--ac-text-muted, #6e6e6e);
  cursor: pointer;
  transition: all var(--ac-motion-fast, 120ms) ease;
}

.rr-icon-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: var(--ac-shadow-float, 0 4px 20px -2px rgba(0, 0, 0, 0.05));
}

.rr-icon-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.rr-icon-btn svg {
  width: 24px;
  height: 24px;
}

/* 录制按钮 - 红色 */
.rr-icon-btn-record {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.rr-icon-btn-record:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.2);
  color: #dc2626;
}

/* 录制中状态 - 脉冲动画 */
.rr-icon-btn-recording {
  animation: pulse-recording 1.5s ease-in-out infinite;
}

@keyframes pulse-recording {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(239, 68, 68, 0);
  }
}

/* 停止按钮 - 深红色 */
.rr-icon-btn-stop {
  background: rgba(185, 28, 28, 0.1);
  color: #b91c1c;
}

.rr-icon-btn-stop:hover:not(:disabled) {
  background: rgba(185, 28, 28, 0.2);
  color: #991b1b;
}

/* 编辑按钮 - 蓝色 */
.rr-icon-btn-edit {
  background: rgba(37, 99, 235, 0.1);
  color: #2563eb;
}

.rr-icon-btn-edit:hover:not(:disabled) {
  background: rgba(37, 99, 235, 0.2);
  color: #1d4ed8;
}

/* 标注按钮 - 绿色 */
.rr-icon-btn-marker {
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
}

.rr-icon-btn-marker:hover:not(:disabled) {
  background: rgba(16, 185, 129, 0.2);
  color: #059669;
}

/* Coming Soon 按钮样式 */
.rr-icon-btn-coming-soon {
  opacity: 0.5;
  cursor: default !important;
}

.rr-icon-btn-coming-soon:hover {
  transform: none !important;
  box-shadow: none !important;
  opacity: 0.6;
}

/* CSS Tooltip - instant display */
.has-tooltip {
  position: relative;
}

.has-tooltip::after {
  content: attr(data-tooltip);
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 10px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.3;
  white-space: nowrap;
  color: var(--ac-text-inverse, #ffffff);
  background-color: var(--ac-text, #1a1a1a);
  border-radius: var(--ac-radius-button, 8px);
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 80ms ease,
    visibility 80ms ease;
  pointer-events: none;
  z-index: 100;
}

.has-tooltip::before {
  content: '';
  position: absolute;
  bottom: calc(100% + 2px);
  left: 50%;
  transform: translateX(-50%);
  border: 4px solid transparent;
  border-top-color: var(--ac-text, #1a1a1a);
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 80ms ease,
    visibility 80ms ease;
  pointer-events: none;
  z-index: 100;
}

.has-tooltip:hover::after,
.has-tooltip:hover::before {
  opacity: 1;
  visibility: visible;
}

/* 首页视图 */
.home-view {
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* 管理入口卡片样式 */
.entry-card {
  background: var(--ac-surface, white);
  border-radius: var(--ac-radius-card, 12px);
  box-shadow: var(--ac-shadow-card, 0 1px 3px rgba(0, 0, 0, 0.08));
  overflow: hidden;
}

.entry-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--ac-border, #e7e5e4);
  cursor: pointer;
  transition: all var(--ac-motion-fast, 120ms) ease;
  text-align: left;
}

.entry-item:last-child {
  border-bottom: none;
}

.entry-item:hover {
  background: var(--ac-hover-bg, #f5f5f4);
}

.entry-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--ac-radius-button, 8px);
  flex-shrink: 0;
}

.entry-icon.workflow {
  background: rgba(37, 99, 235, 0.12);
  color: #2563eb;
}

.entry-icon.marker {
  background: rgba(16, 185, 129, 0.12);
  color: #10b981;
}

.entry-icon.model {
  background: rgba(139, 92, 246, 0.12);
  color: #8b5cf6;
}

.entry-content {
  flex: 1;
  min-width: 0;
}

.entry-title {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: var(--ac-text, #1a1a1a);
  line-height: 1.3;
}

.entry-desc {
  display: block;
  font-size: 12px;
  color: var(--ac-text-subtle, #a8a29e);
  line-height: 1.3;
  margin-top: 2px;
}

.entry-arrow {
  color: var(--ac-text-subtle, #a8a29e);
  flex-shrink: 0;
}

/* Coming Soon Badge */
.coming-soon-badge {
  display: inline-flex;
  align-items: center;
  margin-left: 6px;
  padding: 2px 6px;
  font-size: 9px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--ac-accent, #d97757);
  background: rgba(217, 119, 87, 0.12);
  border-radius: 4px;
  vertical-align: middle;
}

.entry-item-coming-soon {
  opacity: 0.7;
}

.entry-item-coming-soon:hover {
  opacity: 0.85;
}

/* Coming Soon Toast */
.coming-soon-toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  background: var(--ac-text, #1a1a1a);
  color: var(--ac-text-inverse, #ffffff);
  font-size: 13px;
  font-weight: 500;
  border-radius: var(--ac-radius-card, 12px);
  box-shadow: var(--ac-shadow-float, 0 4px 20px -2px rgba(0, 0, 0, 0.15));
  z-index: 1000;
  white-space: nowrap;
}

.toast-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  color: var(--ac-accent, #d97757);
}

/* Toast transition */
.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(12px);
}

/* Brand refresh overrides */
.popup-container {
  height: 600px;
  color: var(--ac-text);
  background: var(--ac-bg);
  border-radius: 0;
  box-shadow: none;
  font-family: var(--ac-font-body);
}

.home-view {
  min-height: 0;
}

.header {
  padding: 14px 18px 12px;
  background: var(--ac-header-bg);
  border-bottom: 1px solid var(--ac-header-border);
}

.header-content {
  gap: 12px;
}

.brand-lockup {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.brand-lockup__mark {
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
}

.brand-lockup__copy {
  min-width: 0;
}

.header-title {
  color: var(--ac-text);
  font-family: var(--ac-font-heading);
  font-size: 16px;
  font-weight: 680;
  line-height: 1.15;
  letter-spacing: 0;
}

.brand-lockup__copy p {
  margin-top: 3px;
  color: var(--ac-text-subtle);
  font: 500 10px/1.2 var(--ac-font-mono);
}

.header-port {
  padding: 5px 7px;
  color: var(--ac-text-muted);
  background: var(--ac-surface-muted);
  border: 1px solid var(--ac-border);
  border-radius: 6px;
  font: 500 10px/1 var(--ac-font-mono);
  white-space: nowrap;
}

.content {
  padding: 14px 16px 10px;
  scrollbar-width: thin;
}

.content::-webkit-scrollbar {
  display: block;
  width: 4px;
}

.section {
  margin-bottom: 17px;
}

.section-title {
  margin-bottom: 8px;
  color: var(--ac-text-muted);
  font-size: 11px;
  font-weight: 650;
  line-height: 1.2;
}

.config-card,
.entry-card {
  background: var(--ac-surface);
  border: 1px solid var(--ac-border);
  border-radius: var(--ac-radius-card);
  box-shadow: var(--ac-shadow-card);
}

.config-card {
  padding: 14px;
}

.status-header {
  margin-bottom: 5px;
}

.status-label,
.port-label,
.mcp-config-label {
  color: var(--ac-text-muted);
  font-size: 11px;
  font-weight: 600;
}

.status-info {
  gap: 7px;
}

.status-dot {
  width: 7px;
  height: 7px;
}

.status-text {
  color: var(--ac-text);
  font-size: 14px;
  font-weight: 650;
}

.status-timestamp {
  color: var(--ac-text-subtle);
  font: 500 10px/1.4 var(--ac-font-mono);
}

.refresh-status-button {
  width: 28px;
  height: 28px;
  padding: 6px;
  color: var(--ac-text-muted);
  border-radius: 6px;
}

.refresh-status-button:hover {
  color: var(--ac-text);
  background: var(--ac-hover-bg);
}

.settings-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
  margin-top: 12px;
}

.port-section {
  gap: 5px;
  margin: 0;
}

.port-input {
  width: 100%;
  height: 34px;
  padding: 0 9px;
  color: var(--ac-text);
  background: var(--ac-surface-muted);
  border: 1px solid var(--ac-border);
  border-radius: 7px;
  font: 600 12px/1 var(--ac-font-mono);
}

.port-input:focus {
  border-color: var(--ac-accent);
  box-shadow: 0 0 0 3px var(--ac-accent-subtle);
}

.config-error {
  margin-top: 7px;
}

.connect-button {
  min-height: 38px;
  margin-top: 12px;
  color: var(--ac-accent-contrast);
  background: var(--ac-accent);
  border: 1px solid var(--ac-accent);
  border-radius: 7px;
  box-shadow: none;
  font-size: 12px;
  font-weight: 650;
}

.connect-button:hover:not(:disabled) {
  background: var(--ac-accent-hover);
  border-color: var(--ac-accent-hover);
  transform: translateY(-1px);
  box-shadow: none;
}

.connect-button:active:not(:disabled) {
  transform: translateY(1px);
}

.mcp-config-section {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--ac-border);
}

.mcp-config-content {
  max-height: 92px;
  background: var(--ac-code-bg);
  border-color: var(--ac-code-border);
  border-radius: 7px;
}

.mcp-config-json {
  color: var(--ac-code-text);
  font-size: 10px;
}

.copy-config-button {
  color: var(--ac-accent);
}

.quick-action-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.rr-icon-btn {
  min-width: 0;
  min-height: 58px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 4px;
  color: var(--ac-text-muted);
  background: var(--ac-surface);
  border: 1px solid var(--ac-border);
  border-radius: 8px;
  box-shadow: none;
  font-size: 10px;
  font-weight: 600;
}

.rr-icon-btn svg {
  width: 17px;
  height: 17px;
}

.rr-icon-btn:hover:not(:disabled) {
  color: var(--ac-accent);
  background: var(--ac-accent-subtle);
  border-color: color-mix(in srgb, var(--ac-accent) 38%, var(--ac-border));
  transform: translateY(-1px);
  box-shadow: none;
}

.rr-icon-btn:disabled {
  color: var(--ac-text-subtle);
  background: var(--ac-surface-muted);
  opacity: 0.58;
}

.entry-card {
  overflow: hidden;
}

.entry-item {
  min-height: 58px;
  gap: 10px;
  padding: 10px 12px;
  background: transparent;
  border-bottom: 1px solid var(--ac-border);
}

.entry-item:hover {
  background: var(--ac-hover-bg-subtle);
}

.entry-icon {
  width: 34px;
  height: 34px;
  color: var(--ac-accent);
  background: var(--ac-accent-subtle);
  border-radius: 7px;
}

.entry-icon.workflow,
.entry-icon.marker {
  color: var(--ac-accent);
  background: var(--ac-accent-subtle);
}

.entry-title {
  color: var(--ac-text);
  font-size: 12px;
  font-weight: 650;
}

.entry-desc {
  color: var(--ac-text-subtle);
  font-size: 10px;
}

.entry-arrow {
  width: 15px;
  height: 15px;
  color: var(--ac-text-subtle);
}

.footer {
  flex-shrink: 0;
  min-height: 42px;
  padding: 8px 16px;
  background: var(--ac-surface);
  border-top: 1px solid var(--ac-border);
}

.footer-links {
  gap: 5px;
}

.footer-link {
  gap: 5px;
  padding: 5px 7px;
  color: var(--ac-text-muted);
  border-radius: 6px;
  font-size: 10px;
}

.footer-link:hover {
  color: var(--ac-text);
  background: var(--ac-hover-bg);
}

.footer-link svg {
  width: 13px;
  height: 13px;
}

.footer-text {
  color: var(--ac-text-subtle);
  font: 500 9px/1 var(--ac-font-mono);
}

@media (prefers-reduced-motion: reduce) {
  .connect-button,
  .rr-icon-btn {
    transition: none;
  }
}
</style>
