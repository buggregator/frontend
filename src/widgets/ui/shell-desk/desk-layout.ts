import type { RouteLocationRaw } from 'vue-router'
import { PAGES_SETTINGS, typePageLink } from '@/shared/constants'
import { EventTypes, RouteName, type EventType } from '@/shared/types'
import type { TabItem } from '@/shared/ui'
import { menuEntry, type MenuEntryId } from '../menu'

// ---- where a page stands (design #12460, B-pages.md) ----

type RouteLike = {
  name?: unknown
  params: Record<string, unknown>
  query?: Record<string, unknown>
}

// list: on the left, with what is opened from it on the right.
// detail: what is opened. full: a page of the whole width. bare: no menu.
export type DeskPlace = 'list' | 'detail' | 'full' | 'bare'

// Lists of one type of events.
const TYPE_LISTS: unknown[] = [RouteName.EventList, RouteName.McpEvents]
const LISTS: unknown[] = [
  ...TYPE_LISTS, RouteName.Home, RouteName.Favorites, RouteName.SentryExceptions,
  RouteName.Traces, RouteName.SentryTraces, RouteName.SentryCrons, RouteName.SentryQueues,
  RouteName.LlmCalls, RouteName.SentryFeedback
]

// The list a page is opened from, when it comes by a link.
const DETAILS: Partial<Record<string, (route: RouteLike) => RouteLocationRaw>> = {
  [RouteName.EventPage]: ({ params }) => typePageLink(String(params.type)),
  [RouteName.McpEvent]: () => typePageLink(EventTypes.Mcp),
  [RouteName.SentryExceptionDetail]: () => ({ name: RouteName.SentryExceptions }),
  [RouteName.SentryTraceDetail]: () => ({ name: RouteName.Traces }),
  [RouteName.SentryCrons]: () => ({ name: RouteName.SentryCrons }),
  [RouteName.SentryCronJob]: () => ({ name: RouteName.SentryCrons }),
  [RouteName.SentryQueueJob]: () => ({ name: RouteName.SentryQueues }),
  [RouteName.SentryFeedback]: () => ({ name: RouteName.SentryFeedback }),
  [RouteName.LlmChat]: () => ({ name: RouteName.LlmCalls })
}

export const placeOf = (route: RouteLike): DeskPlace => {
  // No name: before the first page, or an address that is wrong.
  if (route.name === RouteName.Login) return 'bare'
  // The service map is a page of its own.
  if (route.name === RouteName.Traces && route.query?.view === 'map') return 'full'
  // The table of all jobs beside their list, `?view=all`.
  if (route.name === RouteName.SentryCrons && route.query?.view === 'all') return 'detail'
  // One feedback has no address of its own but in the query.
  if (route.name === RouteName.SentryFeedback && route.query?.id) return 'detail'
  if (LISTS.includes(route.name)) return 'list'
  return DETAILS[String(route.name)] ? 'detail' : 'full'
}

export const listOf = (route: RouteLike) => DETAILS[String(route.name)]?.(route)

// The thing on a detail page: the last part of its address.
const ID_PARAMS = ['id', 'traceId', 'slug', 'chatId']
export const idOf = (route: RouteLike) => {
  if (route.name === RouteName.SentryFeedback) return route.query?.id ? String(route.query.id) : undefined
  if (route.name === RouteName.SentryCrons) return route.query?.view ? String(route.query.view) : undefined
  // Two projects may have a job of the same name.
  if (route.name === RouteName.SentryCronJob && route.query?.project)
    return `${route.query.project}/${route.params.slug}`
  const param = ID_PARAMS.find((name) => typeof route.params[name] === 'string')
  return param ? String(route.params[param]) : undefined
}

// Lists of feed events: the newest one is shown beside the list by itself.
export const feedTypeOf = (route: RouteLike): EventType | 'all' | undefined => {
  if (route.name === RouteName.Home) return 'all'
  if (TYPE_LISTS.includes(route.name)) return route.params.type as EventType
  if (route.name === RouteName.SentryExceptions) return EventTypes.Sentry
  return undefined
}

// ---- the line of words ----

// A word opens the first of its entries that is there; the others are tabs of
// the list. `kinds`: what GET /api/kinds calls the data behind an entry.
export type DeskWord = { id: string; label: string; entries: MenuEntryId[]; group: number }

export const DESK_WORDS: DeskWord[] = [
  { id: 'stream', label: 'Stream', entries: ['home'], group: 0 },
  { id: 'errors', label: 'Errors', entries: ['errors'], group: 1 },
  { id: 'traces', label: 'Traces', entries: ['traces'], group: 1 },
  { id: 'logs', label: 'Logs', entries: ['logs', 'monolog'], group: 1 },
  { id: 'metrics', label: 'Metrics', entries: ['metrics'], group: 1 },
  { id: 'mail', label: 'Mail', entries: ['smtp'], group: 2 },
  { id: 'sms', label: 'SMS', entries: ['sms'], group: 2 },
  { id: 'http', label: 'HTTP', entries: ['http-dump'], group: 2 },
  { id: 'dumps', label: 'Dumps', entries: ['ray', 'var-dump', 'html'], group: 2 },
  { id: 'plugins', label: 'Plugins', entries: ['plugin'], group: 2 },
  { id: 'llm', label: 'LLM', entries: ['llm-calls'], group: 2 },
  { id: 'mcp', label: 'MCP', entries: ['mcp'], group: 2 },
  { id: 'mqtt', label: 'MQTT', entries: ['mqtt'], group: 2 },
  { id: 'checks', label: 'Checks', entries: ['checks'], group: 2 },
  { id: 'profiles', label: 'Profiles', entries: ['profiler', 'xdebug-trace'], group: 3 },
  { id: 'jobs', label: 'Jobs', entries: ['crons'], group: 3 },
  { id: 'broadcast', label: 'Broadcast', entries: ['broadcast'], group: 3 },
  { id: 'inspector', label: 'Inspector', entries: ['inspector'], group: 3 },
  { id: 'csp', label: 'CSP', entries: ['csp'], group: 3 },
  { id: 'mock', label: 'Mock', entries: ['mock-server'], group: 4 },
  { id: 'xdebug', label: 'Xdebug', entries: ['xdebug'], group: 4 }
]

// Their word does not wait for data: tools store nothing, a plugin has to be
// made before there is a card of it, checks are turned on, MCP servers added and
// MQTT apps connected on their page.
const TOOLS: MenuEntryId[] = ['home', 'mock-server', 'xdebug', 'plugin', 'checks', 'mcp', 'mqtt']

const KINDS: Partial<Record<MenuEntryId, string[]>> = {
  errors: ['sentry', 'feedback'],
  crons: ['crons', 'queues'],
  'llm-calls': ['llm']
}

// kinds: null while not known (an older server), then every entry is there.
export const hasData = (id: MenuEntryId, kinds: ReadonlySet<string> | null) =>
  !kinds || TOOLS.includes(id) || (KINDS[id] ?? [id]).some((kind) => kinds.has(kind))

const NAMES: Partial<Record<MenuEntryId, string>> = {
  home: 'Stream', smtp: 'Mail', 'http-dump': 'HTTP', 'var-dump': 'Dump', html: 'HTML pages',
  'llm-calls': 'LLM', 'xdebug-trace': 'Function traces', crons: 'Jobs', profiler: 'Profiles',
  csp: 'CSP', 'mock-server': 'Mock'
}
export const deskName = (id: MenuEntryId) => NAMES[id] ?? menuEntry(id).label

// ---- the pages that share a word: tabs over the list ----

type DeskTabs = { label: string; current: string; tabs: (TabItem & { entry?: MenuEntryId })[] }

const page = (name: RouteName, label: string) => ({ id: name, label, to: { name } })
const type = (id: MenuEntryId, label: string) => ({ id, label, entry: id, to: menuEntry(id).to })

const errors = (view: string, label: string) => ({ id: view, label, to: { name: RouteName.SentryExceptions, query: { view } } })

const TABS: { label: string; tabs: DeskTabs['tabs'] }[] = [
  { label: 'Errors', tabs: [errors('timeline', 'Each'), errors('grouped', 'Grouped'), page(RouteName.SentryFeedback, 'Feedback')] },
  { label: 'Traces', tabs: [page(RouteName.Traces, 'List'), { id: 'map', label: 'Map', to: { name: RouteName.Traces, query: { view: 'map' } } }] },
  { label: 'Logs', tabs: [page(RouteName.Logs, 'All logs'), type('monolog', 'Monolog')] },
  { label: 'Mail', tabs: [type('smtp', 'Inbox'), page(RouteName.SmtpRules, 'Rules')] },
  { label: 'HTTP', tabs: [type('http-dump', 'All'), page(RouteName.ProxyRules, 'Rules')] },
  { label: 'Plugins', tabs: [type('plugin', 'Cards'), page(RouteName.Plugins, 'Plugins')] },
  { label: 'Dumps', tabs: [type('ray', 'Ray'), type('var-dump', 'Dump'), type('html', 'HTML')] },
  { label: 'Profiles', tabs: [type('profiler', 'Profiles'), type('xdebug-trace', 'Functions')] },
  {
    label: 'MCP',
    tabs: [
      page(RouteName.McpTimeline, 'Timeline'), page(RouteName.McpCalls, 'Calls'),
      page(RouteName.McpServers, 'Servers'), page(RouteName.McpTools, 'Tools'),
      page(RouteName.McpProblems, 'Problems'), page(RouteName.McpConnect, 'Connect')
    ]
  },
  { label: 'MQTT', tabs: [page(RouteName.MqttConnections, 'Connections'), page(RouteName.MqttTopics, 'Topics'), page(RouteName.MqttConnect, 'Connect')] },
  { label: 'Jobs', tabs: [page(RouteName.SentryCrons, 'Crons'), page(RouteName.SentryQueues, 'Queues')] }
]

// The tab of a page.
const tabIdOfRoute = (route: RouteLike) => {
  if (TYPE_LISTS.includes(route.name)) return String(route.params.type)
  if (route.name === RouteName.Traces && route.query?.view === 'map') return 'map'
  if (route.name === RouteName.SentryExceptions) return route.query?.view === 'grouped' ? 'grouped' : 'timeline'
  return String(route.name)
}

// isThere: the entry is on this server and has data, or is the open one.
export const deskTabs = (
  route: RouteLike,
  isThere: (id: MenuEntryId) => boolean
): DeskTabs | undefined => {
  const current = tabIdOfRoute(route)
  const section = TABS.find(({ tabs }) => tabs.some(({ id }) => id === current))
  if (!section) return undefined
  const tabs = section.tabs.filter(({ id, entry }) => id === current || !entry || isThere(entry))
  return tabs.length > 1 ? { ...section, tabs, current } : undefined
}

// What the list is called where its word is not beside it.
export const deskTitle = (route: RouteLike, title: string) =>
  TYPE_LISTS.includes(route.name)
    ? (PAGES_SETTINGS[route.params.type as EventTypes]?.title ?? title)
    : title
