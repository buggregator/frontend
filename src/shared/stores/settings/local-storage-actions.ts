import {IDE_KEYS, IDE_KEY_DEFAULT} from "../../constants";
import {clampStickyLimit, STICKY_LIMIT_DEFAULT} from "../../lib/sticky-events/sticky-list";
import {LocalStorageKeys} from "../../types";
import {NAV_VARIANT_DEFAULT, NAV_VARIANTS, THEME_MODES, type NavVariant} from "./constants";

export type ThemeMode = 'light' | 'dark' | 'system'

const prefersDark = () => !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;

// No stored choice, or «system», follows the system theme.
export const getStoredThemeMode = (): ThemeMode => {
  const stored = window?.localStorage.getItem(LocalStorageKeys.Theme);

  return stored === THEME_MODES.LIGHT || stored === THEME_MODES.DARK ? stored : THEME_MODES.SYSTEM;
};

export const setStoredThemeMode = (mode: ThemeMode) => {
  window?.localStorage.setItem(LocalStorageKeys.Theme, mode);
};

// The theme the page shows for a mode: light or dark.
export const resolveTheme = (mode: ThemeMode): 'light' | 'dark' => {
  if (mode === THEME_MODES.SYSTEM) {
    return prefersDark() ? THEME_MODES.DARK : THEME_MODES.LIGHT;
  }

  return mode;
};

export const applyTheme = (theme: 'light' | 'dark') => {
  window?.document?.documentElement?.classList?.toggle(THEME_MODES.DARK, theme === THEME_MODES.DARK);
};

export const getStoredActiveTheme = () => {
  const theme = resolveTheme(getStoredThemeMode());
  applyTheme(theme);

  return theme;
};

export const onSystemThemeChange = (callback: () => void) => {
  window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", callback);
};

export const getStoredFixedHeader = () => {
  const storedValue: string = window?.localStorage.getItem(LocalStorageKeys.Navbar) || "true";

  const isFixed: boolean = storedValue === "true"

  if (isFixed) {
    document?.documentElement?.classList?.add("navbar-fixed");
  } else {
    document?.documentElement?.classList?.remove("navbar-fixed");
  }

  return isFixed;
}

export const setStoredFixedHeader = (state: boolean) => {
  window?.localStorage.setItem(LocalStorageKeys.Navbar, String(state));

  if (state) {
    window?.document?.documentElement?.classList?.add("navbar-fixed");
  } else {
    window?.document?.documentElement?.classList?.remove("navbar-fixed");
  }
}

export const getStoredEventsCountVisibility = (): boolean => {
  const storageValue = window?.localStorage?.getItem(LocalStorageKeys.EventCounts) || "true";

  return storageValue === "true";
};

export const setStoredEventsCountVisibility = (state: boolean) => {
  window?.localStorage?.setItem(LocalStorageKeys.EventCounts, String(state));
}


// On unless the person turned them off.
export const getStoredSingleKeyShortcuts = (): boolean =>
  window?.localStorage?.getItem(LocalStorageKeys.SingleKeyShortcuts) !== "false";

export const setStoredSingleKeyShortcuts = (state: boolean) => {
  window?.localStorage?.setItem(LocalStorageKeys.SingleKeyShortcuts, String(state));
}

// Off unless the person turned them on (the browser asks for permission then).
// Off by default: the feed shows the message only (frontend#283).
export const getStoredMonologInlineContext = (): boolean =>
  window?.localStorage?.getItem(LocalStorageKeys.MonologInlineContext) === "true";

export const setStoredMonologInlineContext = (state: boolean) => {
  window?.localStorage?.setItem(LocalStorageKeys.MonologInlineContext, String(state));
};

export const getStoredDesktopNotifications = (): boolean =>
  window?.localStorage?.getItem(LocalStorageKeys.DesktopNotifications) === "true";

export const setStoredDesktopNotifications = (state: boolean) => {
  window?.localStorage?.setItem(LocalStorageKeys.DesktopNotifications, String(state));
}

// Off unless the person turned them on.
export const getStoredKeyHints = (): boolean =>
  window?.localStorage?.getItem(LocalStorageKeys.KeyHints) === "true";

export const setStoredKeyHints = (state: boolean) => {
  window?.localStorage?.setItem(LocalStorageKeys.KeyHints, String(state));
}

export const getStoredPrimaryCodeEditor = (): IDE_KEYS => {
  const storedCodeEditor = window?.localStorage?.getItem(LocalStorageKeys.CodeEditor);

  return storedCodeEditor && Object.values(IDE_KEYS).includes(storedCodeEditor as IDE_KEYS) ? storedCodeEditor as IDE_KEYS : IDE_KEY_DEFAULT;
};

// True once the person picked an editor in Settings (any valid one, the
// default included); false while the editor is only the default.
export const getStoredIsCodeEditorChosen = (): boolean => {
  const storedCodeEditor = window?.localStorage?.getItem(LocalStorageKeys.CodeEditor);

  return !!storedCodeEditor && Object.values(IDE_KEYS).includes(storedCodeEditor as IDE_KEYS);
};

export const setStoredPrimaryCodeEditor = (editor: string) => {
  window?.localStorage?.setItem(LocalStorageKeys.CodeEditor, editor);
}

export const setStoredCustomFilePathMapping = (mapping: { source_path: string, target_path: string }[]) => {
  window?.localStorage?.setItem(LocalStorageKeys.CustomFilePathMapping, JSON.stringify(mapping));
}

export const getStoredCustomFilePathMapping = (): { source_path: string, target_path: string }[] => {
  const storedMapping = window?.localStorage?.getItem(LocalStorageKeys.CustomFilePathMapping);

  if (storedMapping) {
    try {
      return JSON.parse(storedMapping);
    } catch (e) {
      console.error("Failed to parse custom file path mapping from local storage", e);
      return [];
    }
  }

  return [];
}

export const setStoredIsActiveCustomFilePathMapping = (state: boolean) => {
  window?.localStorage?.setItem(LocalStorageKeys.IsActiveCustomFilePathMapping, String(state));
}

export const getStoredIsActiveCustomFilePathMapping = (): boolean => {
  const storageValue = window?.localStorage?.getItem(LocalStorageKeys.IsActiveCustomFilePathMapping) || "false";

  return storageValue === "true";
}

// Left-menu entries the person turned off (#5949): ids from MENU_ITEMS.
export const getStoredHiddenMenuItems = (): string[] => {
  try {
    const stored = JSON.parse(window?.localStorage?.getItem(LocalStorageKeys.HiddenMenuItems) || "[]");
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
};

export const setStoredHiddenMenuItems = (ids: string[]) => {
  try {
    window?.localStorage?.setItem(LocalStorageKeys.HiddenMenuItems, JSON.stringify(ids));
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
};

// How many events may be sticky at once (frontend#415).
export const getStoredStickyLimit = (): number => {
  const stored = window?.localStorage?.getItem(LocalStorageKeys.StickyLimit);
  return stored ? clampStickyLimit(Number(stored)) : STICKY_LIMIT_DEFAULT;
};

export const setStoredStickyLimit = (limit: number) => {
  window?.localStorage?.setItem(LocalStorageKeys.StickyLimit, String(clampStickyLimit(limit)));
};

// The left menu layout (#9245); an unknown stored value falls back to A.
export const getStoredNavVariant = (): NavVariant => {
  const stored = window?.localStorage?.getItem(LocalStorageKeys.NavVariant);
  return NAV_VARIANTS.includes(stored as NavVariant) ? (stored as NavVariant) : NAV_VARIANT_DEFAULT;
};

export const setStoredNavVariant = (variant: NavVariant) => {
  try {
    window?.localStorage?.setItem(LocalStorageKeys.NavVariant, variant);
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
};
