import { ToolExecutor } from '@/common/tool-handler';
import type { ToolResult } from '@/common/tool-handler';
import { TIMEOUTS, ERROR_MESSAGES } from '@/common/constants';
import { managedTabs } from '@/entrypoints/background/tab-policy';

const PING_TIMEOUT_MS = 300;
const TARGET_MEMORY_TTL_MS = 30_000;

interface RememberedBrowserTarget {
  tabId: number;
  expiresAt: number;
}

let rememberedBrowserTarget: RememberedBrowserTarget | undefined;
let targetLifecycleListenersInstalled = false;

export function resetRememberedBrowserTarget(): void {
  rememberedBrowserTarget = undefined;
}

function installTargetLifecycleListeners(): void {
  if (targetLifecycleListenersInstalled || typeof chrome === 'undefined') return;
  if (!chrome.tabs?.onActivated?.addListener || !chrome.tabs?.onRemoved?.addListener) return;

  chrome.tabs.onActivated.addListener(({ tabId }) => {
    rememberedBrowserTarget = { tabId, expiresAt: Date.now() + TARGET_MEMORY_TTL_MS };
  });
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (rememberedBrowserTarget?.tabId === tabId) resetRememberedBrowserTarget();
  });
  targetLifecycleListenersInstalled = true;
}

/**
 * Base class for browser tool executors
 */
export abstract class BaseBrowserToolExecutor implements ToolExecutor {
  abstract name: string;
  abstract execute(args: any): Promise<ToolResult>;

  /**
   * Inject content script into tab
   */
  protected async injectContentScript(
    tabId: number,
    files: string[],
    injectImmediately = false,
    world: 'MAIN' | 'ISOLATED' = 'ISOLATED',
    allFrames: boolean = false,
    frameIds?: number[],
  ): Promise<void> {
    console.log(`Injecting ${files.join(', ')} into tab ${tabId}`);

    // check if script is already injected
    try {
      const pingFrameId = frameIds?.[0];
      const response = await Promise.race([
        typeof pingFrameId === 'number'
          ? chrome.tabs.sendMessage(
              tabId,
              { action: `${this.name}_ping` },
              { frameId: pingFrameId },
            )
          : chrome.tabs.sendMessage(tabId, { action: `${this.name}_ping` }),
        new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error(`${this.name} Ping action to tab ${tabId} timed out`)),
            PING_TIMEOUT_MS,
          ),
        ),
      ]);

      if (response && response.status === 'pong') {
        console.log(
          `pong received for action '${this.name}' in tab ${tabId}. Assuming script is active.`,
        );
        return;
      } else {
        console.warn(`Unexpected ping response in tab ${tabId}:`, response);
      }
    } catch (error) {
      console.error(
        `ping content script failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    try {
      const target: { tabId: number; allFrames?: boolean; frameIds?: number[] } = { tabId };
      if (frameIds && frameIds.length > 0) {
        target.frameIds = frameIds;
      } else if (allFrames) {
        target.allFrames = true;
      }
      await chrome.scripting.executeScript({
        target,
        files,
        injectImmediately,
        world,
      } as any);
      console.log(`'${files.join(', ')}' injection successful for tab ${tabId}`);
    } catch (injectionError) {
      const errorMessage =
        injectionError instanceof Error ? injectionError.message : String(injectionError);
      console.error(
        `Content script '${files.join(', ')}' injection failed for tab ${tabId}: ${errorMessage}`,
      );
      throw new Error(
        `${ERROR_MESSAGES.TOOL_EXECUTION_FAILED}: Failed to inject content script in tab ${tabId}: ${errorMessage}`,
      );
    }
  }

  /**
   * Send message to tab
   */
  protected async sendMessageToTab(tabId: number, message: any, frameId?: number): Promise<any> {
    try {
      const response =
        typeof frameId === 'number'
          ? await chrome.tabs.sendMessage(tabId, message, { frameId })
          : await chrome.tabs.sendMessage(tabId, message);

      if (response && response.error) {
        throw new Error(String(response.error));
      }

      return response;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(
        `Error sending message to tab ${tabId} for action ${message?.action || 'unknown'}: ${errorMessage}`,
      );

      if (error instanceof Error) {
        throw error;
      }
      throw new Error(errorMessage);
    }
  }

  /**
   * Try to get an existing tab by id. Returns null when not found.
   */
  protected async tryGetTab(tabId?: number): Promise<chrome.tabs.Tab | null> {
    if (typeof tabId !== 'number') return null;
    try {
      const tab = await chrome.tabs.get(tabId);
      if (!tab) return null;
      return tab;
    } catch {
      if (rememberedBrowserTarget?.tabId === tabId) resetRememberedBrowserTarget();
      return null;
    }
  }

  /** Preserve the browser target across sequential MCP calls without focusing its window. */
  protected rememberTargetTab(tab: chrome.tabs.Tab): void {
    if (typeof tab.id !== 'number') return;
    installTargetLifecycleListeners();
    rememberedBrowserTarget = {
      tabId: tab.id,
      expiresAt: Date.now() + TARGET_MEMORY_TTL_MS,
    };
  }

  /** Resolve an explicit tab without silently falling back to a different remembered target. */
  protected async getTargetTabOrThrow(tabId?: number, windowId?: number): Promise<chrome.tabs.Tab> {
    if (typeof tabId === 'number') {
      const explicitTab = await this.tryGetTab(tabId);
      if (!explicitTab) throw new Error(`Tab ${tabId} not found`);
      await this.assertTabAllowed(explicitTab);
      this.rememberTargetTab(explicitTab);
      return explicitTab;
    }
    return this.getActiveTabOrThrowInWindow(windowId);
  }

  /**
   * Get the active tab in the current window. Throws when not found.
   */
  protected async getActiveTabOrThrow(): Promise<chrome.tabs.Tab> {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!active || !active.id) throw new Error('Active tab not found');
    return active;
  }

  /**
   * Optionally focus window and/or activate tab. Defaults preserve current behavior
   * when caller sets activate/focus flags explicitly.
   */
  protected async ensureFocus(
    tab: chrome.tabs.Tab,
    options: { activate?: boolean; focusWindow?: boolean } = {},
  ): Promise<void> {
    this.rememberTargetTab(tab);
    const policy = (await managedTabs.getFocusPolicy?.()) ?? 'agent';
    const activate = policy === 'always' || (policy === 'agent' && options.activate === true);
    const focusWindow = policy === 'always' || (policy === 'agent' && options.focusWindow === true);
    if (focusWindow && typeof tab.windowId === 'number') {
      await chrome.windows.update(tab.windowId, { focused: true });
    }
    if (activate && typeof tab.id === 'number') {
      await chrome.tabs.update(tab.id, { active: true });
    }
  }

  /**
   * Resolve the current tool target. An explicit window wins; otherwise preserve the most recent
   * browser-tool target across windows before falling back to the focused window's active tab.
   */
  protected async getActiveTabInWindow(windowId?: number): Promise<chrome.tabs.Tab | null> {
    if (typeof windowId === 'number') {
      const tabs = await chrome.tabs.query({ active: true, windowId });
      const tab = tabs && tabs[0] ? tabs[0] : null;
      if (tab) await this.assertTabAllowed(tab);
      if (tab) this.rememberTargetTab(tab);
      return tab;
    }
    if (rememberedBrowserTarget && rememberedBrowserTarget.expiresAt > Date.now()) {
      const rememberedTab = await this.tryGetTab(rememberedBrowserTarget.tabId);
      if (rememberedTab) {
        await this.assertTabAllowed(rememberedTab);
        this.rememberTargetTab(rememberedTab);
        return rememberedTab;
      }
    } else {
      resetRememberedBrowserTarget();
    }
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0] ? tabs[0] : null;
    if (tab) await this.assertTabAllowed(tab);
    if (tab) this.rememberTargetTab(tab);
    return tab;
  }

  private async assertTabAllowed(tab: chrome.tabs.Tab): Promise<void> {
    if (typeof tab.id !== 'number') return;
    const protectedUserTabs = (await managedTabs.getUserTabProtection?.()) ?? false;
    if (protectedUserTabs && !(await managedTabs.isManagedTab?.(tab.id))) {
      throw new Error(
        `USER_TAB_PROTECTED: tab ${tab.id} is a user-opened tab; disable user page protection or use a managed tab`,
      );
    }
  }

  /**
   * Same as getActiveTabInWindow, but throws if not found.
   */
  protected async getActiveTabOrThrowInWindow(windowId?: number): Promise<chrome.tabs.Tab> {
    const tab = await this.getActiveTabInWindow(windowId);
    if (!tab || !tab.id) throw new Error('Active tab not found');
    return tab;
  }
}
