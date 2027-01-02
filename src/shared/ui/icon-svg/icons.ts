// The interface icons: one outline set on a 24 × 24 grid, drawn by IconSvg with
// one stroke, in currentColor. One meaning, one name: look here before adding.
// Paths from Tabler Icons 3.61 (MIT, © Paweł Kuna, https://tabler.io/icons);
// the Sentry views (`view-…`), `sticky`, `up` and `flashlight` are our own.
// Logos, the vendor marks of Sentry and Ray, and `host` are drawn in icon-svg.vue.
const CIRCLE = 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0'

export const ICONS = {
  // Where to: a direction, the way back, «opens elsewhere»
  'arrow-right': ['M5 12h14', 'M13 18l6 -6l-6 -6'],
  'arrow-left': ['M5 12h14', 'M11 18l-6 -6l6 -6'],
  'arrow-up': ['M12 5v14', 'M18 11l-6 -6l-6 6'],
  'arrow-down': ['M12 5v14', 'M18 13l-6 6l-6 -6'],
  external: ['M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6', 'M11 13l9 -9', 'M15 4h5v5'],
  fullscreen: ['M4 8v-2a2 2 0 0 1 2 -2h2', 'M4 16v2a2 2 0 0 0 2 2h2', 'M16 4h2a2 2 0 0 1 2 2v2', 'M16 20h2a2 2 0 0 0 2 -2v-2'],

  // Open and close
  'chevron-right': ['M9 6l6 6l-6 6'],
  'chevron-up': ['M6 15l6 -6l6 6'],
  'chevron-down': ['M6 9l6 6l6 -6'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  'sidebar-left': ['M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z', 'M9 4v16'],

  // Actions
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  times: ['M18 6l-12 12', 'M6 6l12 12'],
  edit: ['M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4', 'M13.5 6.5l4 4'],
  'trash-bin': ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12', 'M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3'],
  file: ['M14 3v4a1 1 0 0 0 1 1h4', 'M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z'],
  copy: [
    'M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z',
    'M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1'
  ],
  search: ['M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0', 'M21 21l-6 -6'],
  filter: ['M4 4h16v2.172a2 2 0 0 1 -.586 1.414l-4.414 4.414v7l-6 2v-8.5l-4.48 -4.928a2 2 0 0 1 -.52 -1.345v-2.227'],
  refresh: ['M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4', 'M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4'],
  undo: ['M9 14l-4 -4l4 -4', 'M5 10h11a4 4 0 1 1 0 8h-1'],
  logout: ['M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2', 'M9 12h12', 'M18 15l3 -3l-3 -3'],
  // The raw JSON of an event
  'file-download': ['M7 8l-4 4l4 4', 'M17 8l4 4l-4 4', 'M14 4l-4 16'],
  // Favorites: outline = not in favorites, `filled` = in favorites (Tabler `star`)
  star: ['M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873l-6.158 -3.245'],
  // Keep on top of the list (sticky events, frontend#415): an arrow up to a bar.
  sticky: ['M4 4h16', 'M12 8v12', 'M8 12l4 -4l4 4'],

  // States
  check: ['M5 12l5 5l10 -10'],
  error: [CIRCLE, 'M10 10l4 4m0 -4l-4 4'],
  alert: [
    'M12 9v4',
    'M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0',
    'M12 16h.01'
  ],
  info: [CIRCLE, 'M12 9h.01', 'M11 12h1v4h1'],
  help: [CIRCLE, 'M12 16v.01', 'M12 13a2 2 0 0 0 .914 -3.782a1.98 1.98 0 0 0 -2.414 .483'],
  up: [CIRCLE, 'M12 16v-8', 'M8.5 11.5l3.5 -3.5l3.5 3.5'],
  blocked: [CIRCLE, 'M5.7 5.7l12.6 12.6'],
  circle: [CIRCLE],
  'circle-half': [CIRCLE, 'M12 3v18', 'M12 14l7 -7', 'M12 19l8.5 -8.5', 'M12 9l4.5 -4.5'],
  dot: ['M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0'],
  running: ['M12 3a9 9 0 1 0 9 9'],
  clock: [CIRCLE, 'M12 7v5l3 3'],
  cut: ['M3 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', 'M3 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', 'M8.6 8.6l10.4 10.4', 'M8.6 15.4l10.4 -10.4'],
  lock: ['M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z', 'M11 16a1 1 0 1 0 2 0a1 1 0 1 0 -2 0', 'M8 11v-4a4 4 0 1 1 8 0v4'],
  bolt: ['M13 3v7h6l-8 11v-7h-6z'],
  'bolt-slash': ['M3 3l18 18', 'M15.212 15.21l-4.212 5.79v-7h-6l3.79 -5.21m1.685 -2.32l2.525 -3.47v6m1 1h5l-2.104 2.893'],

  // The debugger and the player
  play: ['M7 4v16l13 -8z'],
  pause: ['M6 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z', 'M14 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1z'],
  stop: ['M5 7a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2z'],
  'step-over': ['M4 14a8 8 0 0 1 15 -3', 'M20 5v6h-6', 'M11 19a1 1 0 1 0 2 0a1 1 0 1 0 -2 0'],
  'step-into': ['M12 3v12', 'M16 11l-4 4l-4 -4', 'M11 20a1 1 0 1 0 2 0a1 1 0 1 0 -2 0'],
  'step-out': ['M12 3v12', 'M16 7l-4 -4l-4 4', 'M11 20a1 1 0 1 0 2 0a1 1 0 1 0 -2 0'],
  layers: ['M12 4l-8 4l8 4l8 -4z', 'M4 12l8 4l8 -4', 'M4 16l8 4l8 -4'],
  agent: [
    'M6 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z',
    'M12 2v2', 'M9 12v9', 'M15 12v9', 'M5 16l4 -2', 'M15 14l4 2', 'M9 18h6', 'M10 8v.01', 'M14 8v.01'
  ],

  // Things
  book: ['M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0', 'M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0', 'M3 6v13', 'M12 6v13', 'M21 6v13'],
  tool: ['M7 10h3v-3l-3.5 -3.5a6 6 0 0 1 8 8l6 6a2 2 0 0 1 -3 3l-6 -6a6 6 0 0 1 -8 -8l3.5 3.5'],
  // The settings of the app or of one tool; a filter is `filter`
  settings: [
    'M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065',
    'M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0'
  ],
  terminal: ['M8 9l3 3l-3 3', 'M13 15h3', 'M3 6a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z'],
  plug: ['M9.785 6l8.215 8.215l-2.054 2.054a5.81 5.81 0 1 1 -8.215 -8.215l2.054 -2.054', 'M4 20l3.5 -3.5', 'M15 4l-3.5 3.5', 'M20 9l-3.5 3.5'],
  'plug-off': [
    'M13.55 17.733a5.806 5.806 0 0 1 -7.356 -4.052a5.81 5.81 0 0 1 1.537 -5.627l2.054 -2.054l7.165 7.165',
    'M4 20l3.5 -3.5', 'M15 4l-3.5 3.5', 'M20 9l-3.5 3.5', 'M16 16l4 4', 'M20 16l-4 4'
  ],
  'mobile-device': ['M6 5a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2z', 'M11 4h2', 'M12 17v.01'],
  'tablet-device': ['M5 4a1 1 0 0 1 1 -1h12a1 1 0 0 1 1 1v16a1 1 0 0 1 -1 1h-12a1 1 0 0 1 -1 -1z', 'M11 17a1 1 0 1 0 2 0a1 1 0 0 0 -2 0'],
  'desktop-device': ['M3 5a1 1 0 0 1 1 -1h16a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1z', 'M7 20h10', 'M9 16v4', 'M15 16v4'],
  sun: ['M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 'M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7'],
  moon: ['M12 3h.393a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z'],

  // The drawn phone of the SMS page
  user: ['M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0', 'M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2'],
  wifi: ['M12 18h.01', 'M9.172 15.172a4 4 0 0 1 5.656 0', 'M6.343 12.343a8 8 0 0 1 11.314 0', 'M3.515 9.515c4.686 -4.687 12.284 -4.687 17 0'],
  bluetooth: ['M7 8l10 8l-5 4v-16l5 4l-10 8'],
  bell: ['M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6', 'M9 17v1a3 3 0 0 0 6 0v-1'],
  flashlight: ['M9 3h6v4l-1.5 3v11h-3v-11l-1.5 -3z', 'M9 6h6'],

  // The drawn calendar of the mail page (Tabler `map-pin`, `align-left`, `repeat`)
  place: ['M9 11a3 3 0 1 0 6 0a3 3 0 0 0 -6 0', 'M17.657 16.657l-4.243 4.243a2 2 0 0 1 -2.827 0l-4.244 -4.243a8 8 0 1 1 11.314 0z'],
  note: ['M4 6h16', 'M4 12h10', 'M4 18h14'],
  repeat: ['M4 12v-3a3 3 0 0 1 3 -3h13m-3 -3l3 3l-3 3', 'M20 12v3a3 3 0 0 1 -3 3h-13m3 3l-3 -3l3 -3'],

  // Views of Sentry lists and traces
  'view-list': ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  'view-map': [
    'M2.5 12a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0', 'M16 5.3a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0',
    'M16 18.7a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0', 'M7.8 10.8l8.4 -4.3', 'M7.8 13.2l8.4 4.3'
  ],
  'view-timeline': ['M6 4.5v15', 'M4 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M4 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M11 7h10', 'M11 17h10'],
  'view-grouped': [
    'M4 5.5a1 1 0 0 1 1 -1h14a1 1 0 0 1 1 1v2.5a1 1 0 0 1 -1 1h-14a1 1 0 0 1 -1 -1z',
    'M4 13a1 1 0 0 1 1 -1h14a1 1 0 0 1 1 1v2.5a1 1 0 0 1 -1 1h-14a1 1 0 0 1 -1 -1z', 'M6 20h12'
  ],
  'view-waterfall': ['M4 6h7', 'M8 12h9', 'M12 18h8'],
  'view-flame': ['M3 20h18', 'M5 15h12', 'M6 10h8', 'M8 5h3'],
  'view-graph': [
    'M9.6 5.3a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0', 'M3.6 18.7a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0',
    'M15.6 18.7a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0', 'M10.8 7.5l-3.6 9', 'M13.2 7.5l3.6 9'
  ],
  'view-sequence': ['M6 4v16', 'M18 4v16', 'M6 9h11', 'M14.5 6.5l2.5 2.5l-2.5 2.5', 'M18 15h-11', 'M9.5 12.5l-2.5 2.5l2.5 2.5'],

  // Entries of the menu: no letters, no common frame, every one its own shape
  // All events: the feed, a card and its lines (Tabler `list-details`)
  events: [
    'M13 5h8',
    'M13 9h5',
    'M13 15h8',
    'M13 19h5',
    'M3 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4',
    'M3 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -4'
  ],
  // Checks: a sheet with a tick (Tabler `checkup-list`)
  checks: ['M9.615 20h-2.615a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v8', 'M14 19l2 2l4 -4', 'M9 8h4', 'M9 12h2'],
  // Traces: the way of a request through services (Tabler `route`)
  trace: [
    'M3 19a2 2 0 1 0 4 0a2 2 0 0 0 -4 0',
    'M19 7a2 2 0 1 0 0 -4a2 2 0 0 0 0 4',
    'M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5'
  ],
  // Logs: the stream of all sources (Tabler `logs`)
  logs: ['M4 12h.01', 'M4 6h.01', 'M4 18h.01', 'M8 18h2', 'M8 12h2', 'M8 6h2', 'M14 6h6', 'M14 12h6', 'M14 18h6'],
  // LLM calls (Tabler `sparkles`)
  llm: [
    'M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6'
  ],
  // A value over time
  chart: ['M4 19h16', 'M4 15l4 -6l4 3l4 -6l4 4'],
  // MCP: a plug, tools an agent is given
  mcp: ['M9 7v-4', 'M15 7v-4', 'M6 7h12v5a6 6 0 0 1 -12 0z', 'M12 18v3'],
  // MQTT: a broker and its clients
  mqtt: [
    'M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M3 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M17 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
    'M10 20a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M6.6 6.2l3.8 4.4', 'M17.4 6.2l-3.8 4.4', 'M12 14v4'
  ],
  // Profiler: where the time burns (Tabler `flame`)
  profiler: [
    'M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.294 -2.333 5.588c0 3.704 3.134 6.706 7 6.706c3.866 0 7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235'
  ],
  // Inspector: timings (Tabler `chart-bar`)
  inspector: [
    'M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -6',
    'M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -10',
    'M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -14',
    'M4 20h14'
  ],
  // CSP reports: blocked by the policy (Tabler `shield-x`)
  shield: [
    'M13.252 20.601c-.408 .155 -.826 .288 -1.252 .399a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3a12 12 0 0 0 8.5 3a12 12 0 0 1 -.19 7.357',
    'M22 22l-5 -5',
    'M17 22l5 -5'
  ],
  // HTTP dumps: request and response (Tabler `arrows-left-right`)
  'http-dump': ['M21 17l-18 0', 'M6 10l-3 -3l3 -3', 'M3 7l18 0', 'M18 20l3 -3l-3 -3'],
  // Var dumps (Tabler `braces`)
  'var-dump': [
    'M7 4a2 2 0 0 0 -2 2v3a2 3 0 0 1 -2 3a2 3 0 0 1 2 3v3a2 2 0 0 0 2 2',
    'M17 4a2 2 0 0 1 2 2v3a2 3 0 0 0 2 3a2 3 0 0 0 -2 3v3a2 2 0 0 1 -2 2'
  ],
  // Xdebug function traces: who called whom (Tabler `binary-tree`)
  'call-tree': [
    'M6 20a2 2 0 1 0 -4 0a2 2 0 0 0 4 0',
    'M16 4a2 2 0 1 0 -4 0a2 2 0 0 0 4 0',
    'M16 20a2 2 0 1 0 -4 0a2 2 0 0 0 4 0',
    'M11 12a2 2 0 1 0 -4 0a2 2 0 0 0 4 0',
    'M21 12a2 2 0 1 0 -4 0a2 2 0 0 0 4 0',
    'M5.058 18.306l2.88 -4.606',
    'M10.061 10.303l2.877 -4.604',
    'M10.065 13.705l2.876 4.6',
    'M15.063 5.7l2.881 4.61'
  ],
  // HTML pages (Tabler `world`)
  'html-page': [
    'M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0',
    'M3.6 9h16.8',
    'M3.6 15h16.8',
    'M11.5 3a17 17 0 0 0 0 18',
    'M12.5 3a17 17 0 0 1 0 18'
  ],
  // SMTP (Tabler `mail`)
  smtp: ['M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-10', 'M3 7l9 6l9 -6'],
  // SMS (Tabler `message-dots`)
  sms: [
    'M12 11v.01',
    'M8 11v.01',
    'M16 11v.01',
    'M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3l12 0'
  ],
  // Broadcast (Tabler `access-point`)
  broadcast: [
    'M12 12l0 .01',
    'M14.828 9.172a4 4 0 0 1 0 5.656',
    'M17.657 6.343a8 8 0 0 1 0 11.314',
    'M9.168 14.828a4 4 0 0 1 0 -5.656',
    'M6.337 17.657a8 8 0 0 1 0 -11.314'
  ],
  // Monolog: the log file (Tabler `file-text`)
  monolog: [
    'M14 3v4a1 1 0 0 0 1 1h4',
    'M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2',
    'M9 9l1 0',
    'M9 13l6 0',
    'M9 17l6 0'
  ],
  // Mock server (Tabler `server-2`)
  'mock-server': [
    'M3 7a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v2a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-2',
    'M3 15a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v2a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3l0 -2',
    'M7 8l0 .01',
    'M7 16l0 .01',
    'M11 8h6',
    'M11 16h6'
  ],
  // Xdebug (Tabler `bug`)
  bug: [
    'M9 9v-1a3 3 0 0 1 6 0v1',
    'M8 9h8a6 6 0 0 1 1 3v3a5 5 0 0 1 -10 0v-3a6 6 0 0 1 1 -3',
    'M3 13l4 0',
    'M17 13l4 0',
    'M12 20l0 -6',
    'M4 19l3.35 -2',
    'M20 19l-3.35 -2',
    'M4 7l3.75 2.4',
    'M20 7l-3.75 2.4'
  ],
  // HTTP proxy (list of channels) (Tabler `router`)
  proxy: [
    'M3 15a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -4',
    'M17 17l0 .01',
    'M13 17l0 .01',
    'M15 13l0 -2',
    'M11.75 8.75a4 4 0 0 1 6.5 0',
    'M8.5 6.5a8 8 0 0 1 13 0'
  ],
  // Observability, the one entry for traces, errors and logs (Tabler `activity`)
  observe: ['M3 12h4l3 8l4 -16l3 8h4']
} as const satisfies Record<string, readonly string[]>

type DrawnName = keyof typeof ICONS

// Names only the brand set draws (icons-brand.ts), and what stands in for them
// here. A stand-in is what this look has always shown in that place.
export const ICON_STAND_INS = {
  home: 'events',
  errors: 'alert',
  metrics: 'view-graph',
  cron: 'clock',
  queue: 'layers',
  webhooks: 'broadcast',
  feedback: 'user',

  // Log levels
  'level-info': 'dot',
  flag: 'info',
  critical: 'error',
  'level-alert': 'error',
  siren: 'error',

  // Attachments by kind
  'file-text': 'file-download',
  'file-code': 'file-download',
  'file-image': 'file-download',
  'file-table': 'file-download',
  'file-archive': 'file-download',
  'file-media': 'file-download',
  'file-other': 'file-download',
  folder: 'file',

  'chevron-left': 'arrow-left',
  'expand-all': 'chevron-down',
  'collapse-all': 'chevron-up',
  download: 'arrow-down',
  link: 'external',
  replay: 'refresh',
  find: 'search',
  sort: 'arrow-down',
  drag: 'menu',
  more: 'menu',
  pin: 'sticky',
  calendar: 'clock'
} as const satisfies Record<string, DrawnName>

export type IconName = DrawnName | keyof typeof ICON_STAND_INS
