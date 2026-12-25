
export enum LocalStorageKeys {
  Theme = "theme",
  Navbar = "navbar",
  EventCounts = "event_counts",
  CodeEditor = "code_editor",
  Token = "token",
  SidebarCollapsed = "sidebar_collapsed",
  CustomFilePathMapping = "custom_file_path_mapping",
  IsActiveCustomFilePathMapping = "is_active_custom_file_path_mapping",
  Period = "period",
  SingleKeyShortcuts = "single_key_shortcuts",
  KeyHints = "key_hints",
  SeenEvents = "seen_events",
  HiddenMenuItems = "hidden_menu_items",
  DesktopNotifications = "desktop_notifications",
  MonologInlineContext = "monolog_inline_context",
  // Sticky events (frontend#415): ids in the order made sticky, and the cap.
  StickyEvents = "sticky_events",
  StickyLimit = "sticky_limit",
  // The left menu layout: a / b / c (#9245, variants of design #9236).
  NavVariant = "nav_variant",
  // The look of the app: today / a / b (#12462).
  Look = "look",
  // Ids of the errors the person has opened (#12501).
  OpenedErrors = "opened_errors",
  // The preview beside the list of traces is on (#12557).
  TracesPreview = "traces_preview",
  // The width of the list in Desk, once its edge was moved.
  DeskListWidth = "desk_list_width",
  // The stream of Desk: opens each new request by itself; alone on the page.
  StreamFollow = "stream_follow",
  StreamWide = "stream_wide",
  // Whose synced settings this browser holds (user id from /api/me, #6772).
  SettingsOwner = "settings_owner",
}

export enum SessionStorageKeys {
  Project = "project",
  LockedEvents = "locked_events",
  // The text in the search of the event lists.
  Search = "search",
  // The open error of the grouped list, and its group.
  OpenGroup = "open_group",
}
