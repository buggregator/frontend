import {defineStore} from "pinia";
import {IDE_KEY_DEFAULT, IDE_KEYS} from "../../constants";
import {REST_API_URL} from "../../lib/io/constants";
import {describeLoadError} from "../../lib/io/request-result";
import {EventTypes, type FilePathMapping, type TMcpSettings, type TSettings} from "../../types";
import {THEME_MODES, type NavVariant} from "./constants";
import {
  getStoredEventsCountVisibility,
  getStoredFixedHeader,
  getStoredActiveTheme,
  getStoredThemeMode,
  setStoredThemeMode,
  resolveTheme,
  applyTheme,
  onSystemThemeChange,
  type ThemeMode,
  setStoredEventsCountVisibility,
  setStoredFixedHeader,
  getStoredPrimaryCodeEditor,
  getStoredIsCodeEditorChosen,
  setStoredPrimaryCodeEditor, setStoredCustomFilePathMapping, getStoredCustomFilePathMapping,
  setStoredIsActiveCustomFilePathMapping, getStoredIsActiveCustomFilePathMapping,
  getStoredSingleKeyShortcuts, setStoredSingleKeyShortcuts,
  getStoredKeyHints, setStoredKeyHints,
  getStoredStickyLimit, setStoredStickyLimit,
  getStoredDesktopNotifications, setStoredDesktopNotifications,
  getStoredMonologInlineContext, setStoredMonologInlineContext,
  getStoredHiddenMenuItems, setStoredHiddenMenuItems,
  getStoredNavVariant, setStoredNavVariant,
} from "./local-storage-actions";
import {toUpdateInfo, type UpdateInfo} from "./update-info";

export const useSettingsStore = defineStore("settingsStore", {
  state: () => ({
    apiVersion: '',
    // A newer server release, from the server's own check; null = show nothing.
    update: null as UpdateInfo | null,
    isFetched: false,
    // Why the settings could not be loaded; the app shows it instead of a
    // blank page (audit 1.9).
    fetchError: '',
    isAuthEnabled: false,
    authLogicUrl: '/login',
    codeEditor: getStoredPrimaryCodeEditor() || IDE_KEY_DEFAULT,
    // Picked in Settings, not just the default: then it wins over an IDE link
    // the SDK sent (VarDumper file_link).
    isCodeEditorChosen: getStoredIsCodeEditorChosen(),
    // What the person picked: light, dark or system.
    themeMode: getStoredThemeMode(),
    // What the page shows now: light or dark.
    themeType: getStoredActiveTheme() as string,
    isFixedHeader: getStoredFixedHeader(),
    isVisibleEventCounts: getStoredEventsCountVisibility(),
    isSingleKeyShortcutsEnabled: getStoredSingleKeyShortcuts(),
    // Small key badges: a hint bar on event pages, hints under inputs.
    isKeyHintsEnabled: getStoredKeyHints(),
    // A browser notification on a new error while the window is away (#6604).
    isDesktopNotificationsEnabled: getStoredDesktopNotifications(),
    // Monolog context and extra under the message in the feed (frontend#283).
    isMonologInlineContext: getStoredMonologInlineContext(),
    // How many events may be sticky above the feed at once (frontend#415).
    stickyLimit: getStoredStickyLimit(),
    // The types the server says it has. A newer server can list one this UI
    // does not know: its events still show, with the default card.
    availableEvents: [] as string[],
    // From /api/settings `ports`; null on older servers (setup help uses defaults).
    ports: null as Record<string, number> | null,
    // How an AI agent connects (MCP); null on servers before 2.24.0.
    mcp: null as TMcpSettings | null,
    isActiveFilePathMapping: getStoredIsActiveCustomFilePathMapping() || false,
    customFilePathMapping: getStoredCustomFilePathMapping() || [],
    // Left-menu entries turned off in Settings › Menu; their events are still stored.
    hiddenMenuItems: getStoredHiddenMenuItems(),
    // The left menu layout, Settings › Menu (#9245).
    navVariant: getStoredNavVariant(),
  }),
  getters: {
    // The server gives the path with or without its leading slash.
    loginLinkUrl: ({ authLogicUrl }) => `${REST_API_URL}/${authLogicUrl.replace(/^\/+/, '')}`,
    // The server serves mocks from its http-dump module (#6019).
    isMockServerAvailable: ({ availableEvents }) => availableEvents.includes(EventTypes.HttpDump),
  },
  actions: {
    async fetchSettings(): Promise<TSettings | null> {
      // TODO: need to remove fetch out of the store
      let settings: TSettings | null = null
      this.fetchError = ''

      try {
        const response = await fetch(`${REST_API_URL}/api/settings`)

        if (!response.ok) {
          throw Object.assign(new Error(response.statusText), { status: response.status })
        }

        settings = await response.json()
      } catch (e) {
        console.error(e);
        this.fetchError = describeLoadError(e)
      }

      if (settings?.version) {
        this.apiVersion = settings.version
      }

      if (settings?.auth) {
        this.isAuthEnabled = settings.auth.enabled;
        this.authLogicUrl = settings.auth.login_url;
      }

      this.update = toUpdateInfo(settings?.update)

      this.ports = settings?.ports ?? null
      this.mcp = settings?.mcp ?? null

      // TODO: meed to move to the events store
      // The server's enabled modules: top-level `events`; `client.events` on
      // older servers; neither: every type.
      this.availableEvents = settings?.events ?? settings?.client?.events ?? Object.values(EventTypes);

      this.isFetched = !!settings

      return settings
    },
    // Picks up preferences written to localStorage from elsewhere (settings
    // synced from the server on sign-in, #6772).
    reloadStoredPreferences() {
      this.$patch({
        codeEditor: getStoredPrimaryCodeEditor() || IDE_KEY_DEFAULT,
        isCodeEditorChosen: getStoredIsCodeEditorChosen(),
        isFixedHeader: getStoredFixedHeader(),
        isVisibleEventCounts: getStoredEventsCountVisibility(),
        isSingleKeyShortcutsEnabled: getStoredSingleKeyShortcuts(),
        isKeyHintsEnabled: getStoredKeyHints(),
        stickyLimit: getStoredStickyLimit(),
        isDesktopNotificationsEnabled: getStoredDesktopNotifications(),
        isMonologInlineContext: getStoredMonologInlineContext(),
        isActiveFilePathMapping: getStoredIsActiveCustomFilePathMapping() || false,
        customFilePathMapping: getStoredCustomFilePathMapping() || [],
        hiddenMenuItems: getStoredHiddenMenuItems(),
        navVariant: getStoredNavVariant(),
      })
      // Shown, not written back: a missing key stays missing.
      this.themeMode = getStoredThemeMode();
      this.themeType = resolveTheme(this.themeMode);
      applyTheme(this.themeType as 'light' | 'dark')
    },
    changeTheme() {
      this.setThemeMode(this.themeType === THEME_MODES.DARK ? THEME_MODES.LIGHT : THEME_MODES.DARK)
    },
    setThemeMode(mode: ThemeMode) {
      this.themeMode = mode;
      this.themeType = resolveTheme(mode);

      setStoredThemeMode(mode)
      applyTheme(this.themeType as 'light' | 'dark')
    },
    // In System the page follows the system theme while it is open; call once.
    watchSystemTheme() {
      onSystemThemeChange(() => {
        if (this.themeMode === THEME_MODES.SYSTEM) {
          this.setThemeMode(THEME_MODES.SYSTEM)
        }
      })
    },
    changeNavbar() {
      this.isFixedHeader = !this.isFixedHeader;

      setStoredFixedHeader(this.isFixedHeader)
    },
    changeSingleKeyShortcuts() {
      this.isSingleKeyShortcutsEnabled = !this.isSingleKeyShortcutsEnabled;

      setStoredSingleKeyShortcuts(this.isSingleKeyShortcutsEnabled)
    },
    setDesktopNotifications(state: boolean) {
      this.isDesktopNotificationsEnabled = state;

      setStoredDesktopNotifications(state)
    },
    changeMonologInlineContext() {
      this.isMonologInlineContext = !this.isMonologInlineContext;

      setStoredMonologInlineContext(this.isMonologInlineContext)
    },
    setStickyLimit(limit: number) {
      setStoredStickyLimit(limit);
      this.stickyLimit = getStoredStickyLimit();
    },
    changeKeyHints() {
      this.isKeyHintsEnabled = !this.isKeyHintsEnabled;

      setStoredKeyHints(this.isKeyHintsEnabled)
    },
    setNavVariant(variant: NavVariant) {
      this.navVariant = variant;
      setStoredNavVariant(variant);
    },
    setMenuItemHidden(id: string, hidden: boolean) {
      const rest = this.hiddenMenuItems.filter((item) => item !== id);
      this.hiddenMenuItems = hidden ? [...rest, id] : rest;

      setStoredHiddenMenuItems(this.hiddenMenuItems)
    },
    showAllMenuItems() {
      this.hiddenMenuItems = [];

      setStoredHiddenMenuItems([])
    },
    changeEventCountsVisibility() {
      this.isVisibleEventCounts = !this.isVisibleEventCounts;

      setStoredEventsCountVisibility(this.isVisibleEventCounts)
    },
    changeActiveCodeEditor(editor: IDE_KEYS) {
      this.codeEditor = editor;
      this.isCodeEditorChosen = true;

      setStoredPrimaryCodeEditor(editor);
    },
    setCustomFilePathMapping(mapping: FilePathMapping[]) {
      this.customFilePathMapping = mapping;

      setStoredCustomFilePathMapping(mapping)
    },
    changeIsActiveFilePathMapping(state: boolean) {
      this.isActiveFilePathMapping = state;

      setStoredIsActiveCustomFilePathMapping(state);
    }
  },
});
