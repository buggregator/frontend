import { computed, ref, shallowRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { PAGES_SETTINGS } from '../../constants/pages'
import { EventTypes, RouteName } from '../../types'

// The one list of keyboard shortcuts. Handlers look keys up here, and the
// «Keyboard shortcuts» dialog lists it, so the two cannot drift apart.

export type ShortcutGroupId = 'everywhere' | 'event-list' | 'stream' | 'sentry-breadcrumbs' | 'search' | 'filters'

export const SHORTCUT_GROUPS: { id: ShortcutGroupId, title: string }[] = [
  { id: 'everywhere', title: 'Everywhere' },
  { id: 'event-list', title: 'Event list' },
  // Desk only.
  { id: 'stream', title: 'Stream' },
  { id: 'sentry-breadcrumbs', title: 'Sentry event: breadcrumbs' },
  { id: 'search', title: 'Search box' },
  { id: 'filters', title: 'Filters of a list' },
]

// Event types in the order of the digit keys 1–9 (the sidebar order), in a look
// whose menu does not say its own.
export const NAV_TYPES: EventTypes[] = [
  EventTypes.Sentry,
  EventTypes.Profiler,
  EventTypes.Smtp,
  EventTypes.Sms,
  EventTypes.HttpDump,
  EventTypes.Inspector,
  EventTypes.VarDump,
  EventTypes.Monolog,
  EventTypes.RayDump,
]

export type Shortcut = {
  id: string
  group: ShortcutGroupId
  keys: string[]     // KeyboardEvent.key values that trigger it
  caps?: string[]    // what the dialog shows, when it differs from keys
  label: string
  singleKey: boolean // off with the «Single-key shortcuts» setting
}

// Where a digit key goes. `type`: only while this server takes such events.
export type NavTarget = { id: string, label: string, to: RouteLocationRaw, type?: EventTypes }

const TYPE_TARGETS: NavTarget[] = NAV_TYPES.map((type) => ({
  id: type,
  label: PAGES_SETTINGS[type].title,
  to: { name: RouteName.EventList, params: { type } },
  type,
}))

// The menu of the look on screen, for keys 0–9; its first entry is all events,
// in every look. null: the event types.
export const menuTargets = shallowRef<NavTarget[] | null>(null)
const navTargets = computed(() => menuTargets.value?.slice(1, 10) ?? TYPE_TARGETS)
export const navTargetOf = (shortcutId: string) => navTargets.value.find(({ id }) => shortcutId === `go-${id}`)

const navShortcuts = computed<Shortcut[]>(() =>
  navTargets.value.map(({ id, label }, i) => ({
    id: `go-${id}`,
    group: 'everywhere',
    keys: [String(i + 1)],
    label,
    singleKey: true,
  }))
)

const FIXED: Shortcut[] = [
  { id: 'help', group: 'everywhere', keys: ['?'], label: 'Show this list', singleKey: true },
  // Handled by itself (it needs Ctrl or ⌘); no plain key triggers it.
  { id: 'palette', group: 'everywhere', keys: [], caps: ['Ctrl/⌘ K'], label: 'Go to a page, project, setting or action', singleKey: false },
  // The same: Ctrl or ⌘.
  { id: 'undo', group: 'everywhere', keys: [], caps: ['Ctrl/⌘ Z'], label: 'Undo a clear or a deletion, while its notice is shown', singleKey: false },
  { id: 'go-home', group: 'everywhere', keys: ['0'], label: 'All events', singleKey: true },
  { id: 'go-favorites', group: 'everywhere', keys: ['f'], label: 'Favorites', singleKey: true },
  { id: 'pause', group: 'everywhere', keys: ['p'], label: 'Pause / resume live updates', singleKey: true },

  { id: 'list-next', group: 'event-list', keys: ['j', 'ArrowDown'], caps: ['j', '↓'], label: 'Next event; next trace or log line', singleKey: true },
  { id: 'list-prev', group: 'event-list', keys: ['k', 'ArrowUp'], caps: ['k', '↑'], label: 'Previous event, trace or log line', singleKey: true },
  { id: 'list-open', group: 'event-list', keys: ['Enter'], label: 'Open event', singleKey: true },
  { id: 'list-delete', group: 'event-list', keys: ['x'], label: 'Delete event', singleKey: true },
  { id: 'list-pin', group: 'event-list', keys: ['l'], label: 'Add to / remove from favorites', singleKey: true },
  { id: 'list-sticky', group: 'event-list', keys: ['t'], label: 'Keep event on top of the list / release it', singleKey: true },
  { id: 'list-copy', group: 'event-list', keys: ['y'], label: 'Copy payload to clipboard', singleKey: true },
  { id: 'list-screenshot', group: 'event-list', keys: ['s'], label: 'Screenshot to clipboard', singleKey: true },
  { id: 'list-clear', group: 'event-list', keys: ['Escape'], caps: ['Esc'], label: 'Clear selection', singleKey: true },

  { id: 'stream-error', group: 'stream', keys: ['e'], label: 'Next error you have not opened', singleKey: true },
  { id: 'stream-new', group: 'stream', keys: ['n'], label: 'Show the new events', singleKey: true },
  { id: 'stream-wide', group: 'stream', keys: ['w'], label: 'Wide list / beside the open event', singleKey: true },
  { id: 'section-prev', group: 'stream', keys: ['['], label: 'Previous section of the open event', singleKey: true },
  { id: 'section-next', group: 'stream', keys: [']'], label: 'Next section of the open event', singleKey: true },

  { id: 'crumbs-prev', group: 'sentry-breadcrumbs', keys: ['k', 'ArrowUp'], caps: ['k', '↑'], label: 'Previous breadcrumb', singleKey: false },
  { id: 'crumbs-next', group: 'sentry-breadcrumbs', keys: ['j', 'ArrowDown'], caps: ['j', '↓'], label: 'Next breadcrumb', singleKey: false },
  { id: 'crumbs-close', group: 'sentry-breadcrumbs', keys: ['Escape'], caps: ['Esc'], label: 'Close details', singleKey: false },

  { id: 'search-focus', group: 'search', keys: ['/'], label: 'Focus the search box', singleKey: true },
  { id: 'search-clear', group: 'search', keys: ['Escape'], caps: ['Esc'], label: 'Clear and leave the search box', singleKey: false },

  { id: 'filters-first', group: 'filters', keys: ['F'], caps: ['Shift F'], label: 'Go to the first filter', singleKey: true },
  { id: 'filters-reset', group: 'filters', keys: ['R'], caps: ['Shift R'], label: 'Reset all filters', singleKey: true },
  // Of the focused filter: always on.
  { id: 'filters-move', group: 'filters', keys: ['ArrowLeft', 'ArrowRight'], caps: ['←', '→'], label: 'Previous / next filter', singleKey: false },
  { id: 'filters-open', group: 'filters', keys: ['ArrowDown'], caps: ['↓'], label: 'Open the list of the filter', singleKey: false },
  { id: 'filters-exclude', group: 'filters', keys: [], caps: ['Shift Enter'], label: 'Hide the marked value (where a list has «not»)', singleKey: false },
  { id: 'filters-clear', group: 'filters', keys: ['Delete'], label: 'Reset the focused filter', singleKey: false },
]

export const allShortcuts = (): Shortcut[] => {
  const at = FIXED.findIndex(({ id }) => id === 'go-favorites') + 1
  const home = menuTargets.value?.[0]?.label
  const fixed = home ? FIXED.map((s) => (s.id === 'go-home' ? { ...s, label: home } : s)) : FIXED
  return [...fixed.slice(0, at), ...navShortcuts.value, ...fixed.slice(at)]
}

// How many streams are on the page: its keys do nothing without one, and the
// dialog leaves them out.
export const mountedStreams = ref(0)

// The shortcut a key triggers in a group, or null.
export const shortcutFor = (group: ShortcutGroupId, key: string): string | null =>
  allShortcuts().find((s) => s.group === group && s.keys.includes(key))?.id ?? null

export const shortcutsIn = (group: ShortcutGroupId): Shortcut[] => allShortcuts().filter((s) => s.group === group)

export const capsOf = (s: Shortcut): string[] => s.caps ?? s.keys

export const shortcutById = (id: string): Shortcut | undefined => allShortcuts().find((s) => s.id === id)

// Hint bars: a few keys of the page, shown when «Show key hints» is on.
// Each hint names registry ids, so a hint cannot show a key that does nothing.
export type HintSpec = {
  ids: string[]
  caps?: string[] // shown instead of the first cap of each id (e.g. «1–9»)
  label: string
  menuLabel?: string // instead of the label while the digits go by the menu
  needsSearchBox?: boolean // its key works only while a search box is on the page
}

// How many search boxes are on the page: `/` does nothing without one
// (e.g. Sentry exceptions in Timeline mode). The search box counts itself.
export const mountedSearchBoxes = ref(0)

export type HintBarId = 'event-list' | 'event-page'

export const HINT_BARS: Record<HintBarId, HintSpec[]> = {
  'event-list': [
    { ids: ['list-next', 'list-prev'], label: 'events' },
    { ids: ['list-open'], label: 'open' },
    { ids: ['list-pin'], label: 'favorite' },
    { ids: ['list-sticky'], label: 'on top' },
    { ids: ['list-delete'], label: 'delete' },
    { ids: ['search-focus'], label: 'find', needsSearchBox: true },
    { ids: ['help'], label: 'all keys' },
  ],
  'event-page': [
    { ids: ['go-home'], label: 'all events' },
    { ids: [], caps: ['1–9'], label: 'event types', menuLabel: 'pages' },
    { ids: ['go-favorites'], label: 'favorites' },
    { ids: ['help'], label: 'all keys' },
  ],
}

export const hintsOf = (bar: HintBarId): { caps: string[], label: string }[] =>
  HINT_BARS[bar].filter((spec) => !spec.needsSearchBox || mountedSearchBoxes.value > 0).map((spec) => ({
    caps: spec.caps ?? spec.ids.map((id) => capsOf(shortcutById(id)!)[0]),
    label: (menuTargets.value && spec.menuLabel) || spec.label,
  }))
