/**
 * Composable for managing UI theme.
 * Handles theme persistence and application.
 */
import { ref, type Ref } from 'vue';

/** Available theme identifiers */
export type UiThemeId =
  | 'warm-editorial'
  | 'blueprint-architect'
  | 'zen-journal'
  | 'neo-pop'
  | 'dark-console'
  | 'swiss-grid';

/** Storage key for persisting theme preference */
const STORAGE_KEY_THEME = 'uiTheme';

/** Default theme when none is set */
const DEFAULT_THEME: UiThemeId = 'warm-editorial';

/** Valid theme IDs for validation */
const VALID_THEMES: UiThemeId[] = [
  'warm-editorial',
  'blueprint-architect',
  'zen-journal',
  'neo-pop',
  'dark-console',
  'swiss-grid',
];

/** Theme display names for UI */
export const THEME_LABELS: Record<UiThemeId, string> = {
  'warm-editorial': 'Workbench',
  'blueprint-architect': 'Blueprint',
  'zen-journal': 'Zen',
  'neo-pop': 'Neo-Pop',
  'dark-console': 'Console',
  'swiss-grid': 'Swiss',
};

export interface UseUiTheme {
  /** Current theme ID */
  theme: Ref<UiThemeId>;
  /** Whether theme has been loaded from storage */
  ready: Ref<boolean>;
  /** Set and persist a new theme */
  setTheme: (id: UiThemeId) => Promise<void>;
  /** Load theme from storage (call on mount) */
  initTheme: () => Promise<void>;
  /** Apply theme to a DOM element */
  applyTo: (el: HTMLElement) => void;
  /** Get the preloaded theme from document (set by main.ts) */
  getPreloadedTheme: () => UiThemeId;
}

/**
 * Check if a string is a valid theme ID
 */
function isValidTheme(value: unknown): value is UiThemeId {
  return typeof value === 'string' && VALID_THEMES.includes(value as UiThemeId);
}

/**
 * Get theme from document element (preloaded by main.ts)
 */
function getThemeFromDocument(): UiThemeId {
  const value = document.documentElement.dataset.uiTheme;
  return isValidTheme(value) ? value : DEFAULT_THEME;
}

/**
 * Composable for managing UI theme
 */
export function useUiTheme(): UseUiTheme {
  // Initialize with preloaded theme (or default)
  const theme = ref<UiThemeId>(getThemeFromDocument());
  const ready = ref(false);

  /**
   * Load theme from chrome.storage.local
   */
  async function initTheme(): Promise<void> {
    try {
      const result = await chrome.storage.local.get(STORAGE_KEY_THEME);
      const stored = result[STORAGE_KEY_THEME];

      if (isValidTheme(stored)) {
        theme.value = stored;
      } else {
        // Use preloaded or default
        theme.value = getThemeFromDocument();
      }
    } catch (error) {
      console.error('[useUiTheme] Failed to load theme:', error);
      theme.value = getThemeFromDocument();
    } finally {
      ready.value = true;
    }
  }

  /**
   * Set and persist a new theme
   */
  async function setTheme(id: UiThemeId): Promise<void> {
    if (!isValidTheme(id)) {
      console.warn('[useUiTheme] Invalid theme ID:', id);
      return;
    }

    // Update immediately for responsive UI
    theme.value = id;

    // Also update document element for consistency
    document.documentElement.dataset.uiTheme = id;

    // Persist to storage
    try {
      await chrome.storage.local.set({ [STORAGE_KEY_THEME]: id });
    } catch (error) {
      console.error('[useUiTheme] Failed to save theme:', error);
    }
  }

  /**
   * Apply theme to a DOM element
   */
  function applyTo(el: HTMLElement): void {
    el.dataset.uiTheme = theme.value;
  }

  /**
   * Get the preloaded theme from document
   */
  function getPreloadedTheme(): UiThemeId {
    return getThemeFromDocument();
  }

  return {
    theme,
    ready,
    setTheme,
    initTheme,
    applyTo,
    getPreloadedTheme,
  };
}

/**
 * Preload theme before Vue mounts (call in main.ts)
 * This prevents theme flashing on page load.
 */
export async function preloadUiTheme(): Promise<UiThemeId> {
  let themeId: UiThemeId = DEFAULT_THEME;

  try {
    const result = await chrome.storage.local.get(STORAGE_KEY_THEME);
    const stored = result[STORAGE_KEY_THEME];

    if (isValidTheme(stored)) {
      themeId = stored;
    }
  } catch (error) {
    console.error('[preloadUiTheme] Failed to load theme:', error);
  }

  // Set on document element for immediate application
  document.documentElement.dataset.uiTheme = themeId;

  return themeId;
}
