import type { RouteLocationRaw } from 'vue-router'
import { GENAI_MODULE, MCP_MODULE, MENU_TOOL_IDS, PAGES_SETTINGS, typePageLink } from '@/shared/constants'
import { EventTypes, RouteName, type EventType } from '@/shared/types'

// The one list of what a menu can open (#12476), for the shells of all looks.
// A new page is one entry here; each menu (layouts.ts) says where it stands.
export type MenuEntry = {
  id: string
  label: string
  icon: string
  to: RouteLocationRaw
  // Feed event types behind it: their counts and «N new», and their pages.
  types: EventType[]
  // Its pages: the one it opens and those that belong to it.
  routes: RouteName[]
  // What Settings › Menu hides it by: an event type or a MENU_TOOL_IDS value.
  // Without it the entry is always there.
  settingId?: string
  // Server modules that fill it: one of them is enough. Empty: always there.
  modules: string[]
  // The number it shows from the counts across sources (useKindCounts).
  count?: 'errors' | 'traces' | 'logs'
}

const SENTRY = { modules: [EventTypes.Sentry], settingId: EventTypes.Sentry }

const typeEntry = (type: EventTypes, routes: RouteName[] = []): MenuEntry => ({
  id: type,
  label: PAGES_SETTINGS[type].sidebarTitle,
  icon: PAGES_SETTINGS[type].iconName,
  to: typePageLink(type),
  types: [type],
  routes,
  settingId: type,
  modules: [type]
})

export const MENU_ENTRIES = {
  home: {
    id: 'home', label: 'All events', icon: 'events', to: { name: RouteName.Home },
    types: [], routes: [RouteName.Home], modules: []
  },
  errors: {
    ...SENTRY, id: 'errors', label: 'Errors', icon: 'errors', to: { name: RouteName.SentryExceptions },
    types: [EventTypes.Sentry],
    routes: [RouteName.SentryExceptions, RouteName.SentryExceptionDetail, RouteName.SentryFeedback],
    count: 'errors'
  },
  traces: {
    ...SENTRY, id: 'traces', label: 'Traces', icon: 'trace', to: { name: RouteName.Traces },
    types: [], routes: [RouteName.Traces, RouteName.SentryTraces, RouteName.SentryTraceDetail],
    count: 'traces'
  },
  // One stream of Monolog, Sentry and OTel logs (#9258).
  logs: {
    id: 'logs', label: 'Logs', icon: 'logs', to: { name: RouteName.Logs },
    types: [], routes: [RouteName.Logs, RouteName.SentryLogs],
    settingId: MENU_TOOL_IDS.logs, modules: [EventTypes.Monolog, EventTypes.Sentry], count: 'logs'
  },
  metrics: {
    ...SENTRY, id: 'metrics', label: 'Metrics', icon: 'metrics', to: { name: RouteName.SentryMetrics },
    types: [], routes: [RouteName.SentryMetrics]
  },
  crons: {
    ...SENTRY, id: 'crons', label: 'Crons, queues', icon: 'cron', to: { name: RouteName.SentryCrons },
    types: [],
    routes: [RouteName.SentryCrons, RouteName.SentryCronJob, RouteName.SentryQueues, RouteName.SentryQueueJob]
  },
  'llm-calls': {
    id: 'llm-calls', label: 'LLM calls', icon: 'llm', to: { name: RouteName.LlmCalls },
    types: [], routes: [RouteName.LlmCalls, RouteName.LlmChat],
    settingId: MENU_TOOL_IDS.llmCalls, modules: [GENAI_MODULE]
  },
  mcp: {
    id: 'mcp', label: 'MCP', icon: 'mcp', to: { name: RouteName.McpCalls },
    types: [EventTypes.Mcp],
    routes: [RouteName.McpCalls, RouteName.McpTimeline, RouteName.McpServers, RouteName.McpTools, RouteName.McpProblems, RouteName.McpConnect, RouteName.McpEvents, RouteName.McpEvent],
    settingId: MENU_TOOL_IDS.mcp, modules: [MCP_MODULE]
  },
  mqtt: {
    id: 'mqtt', label: 'MQTT', icon: 'mqtt', to: { name: RouteName.MqttConnections },
    types: [EventTypes.Mqtt],
    routes: [RouteName.MqttConnections, RouteName.MqttTopics, RouteName.MqttConnect],
    settingId: MENU_TOOL_IDS.mqtt, modules: [EventTypes.Mqtt]
  },
  // The runs of tests and linters, kept from the cards of plugins (#14338).
  checks: {
    id: 'checks', label: 'Checks', icon: 'checks', to: { name: RouteName.Checks },
    types: [], routes: [RouteName.Checks],
    settingId: MENU_TOOL_IDS.checks, modules: [EventTypes.Plugin]
  },
  smtp: typeEntry(EventTypes.Smtp, [RouteName.SmtpRules]),
  sms: typeEntry(EventTypes.Sms),
  'http-dump': typeEntry(EventTypes.HttpDump, [RouteName.ProxyRules]),
  ray: typeEntry(EventTypes.RayDump),
  'var-dump': typeEntry(EventTypes.VarDump),
  html: typeEntry(EventTypes.Html),
  plugin: typeEntry(EventTypes.Plugin, [RouteName.Plugins]),
  monolog: typeEntry(EventTypes.Monolog),
  broadcast: typeEntry(EventTypes.Broadcast, [RouteName.Broadcast]),
  profiler: typeEntry(EventTypes.Profiler, [RouteName.ProfilerCompare]),
  inspector: typeEntry(EventTypes.Inspector),
  csp: typeEntry(EventTypes.Csp),
  'xdebug-trace': typeEntry(EventTypes.XdebugTrace),
  // The server serves mocks from its http-dump module (#6019).
  'mock-server': {
    id: 'mock-server', label: 'Mock server', icon: 'mock-server', to: { name: RouteName.MockServer },
    types: [], routes: [RouteName.MockServer],
    settingId: MENU_TOOL_IDS.mockServer, modules: [EventTypes.HttpDump]
  },
  // Not among the server's modules: useXdebugEnabled asks for it.
  xdebug: {
    id: 'xdebug', label: 'Xdebug', icon: 'bug', to: { name: RouteName.Xdebug },
    types: [], routes: [RouteName.Xdebug], settingId: MENU_TOOL_IDS.xdebug, modules: ['xdebug']
  },
  favorites: {
    id: 'favorites', label: 'Favorites', icon: 'star', to: { name: RouteName.Favorites },
    types: [], routes: [RouteName.Favorites], modules: []
  },
  // The server's own pages are opened from Settings and the user menu.
  settings: {
    id: 'settings', label: 'Settings', icon: 'settings', to: { name: RouteName.Settings },
    types: [], routes: [RouteName.Settings, RouteName.Metrics, RouteName.Audit], modules: []
  }
} satisfies Record<string, MenuEntry>

export type MenuEntryId = keyof typeof MENU_ENTRIES
export const menuEntry = (id: MenuEntryId): MenuEntry => MENU_ENTRIES[id]

// Pages no menu opens: the way in, and an address that is wrong.
export const PAGES_WITHOUT_ENTRY: RouteName[] = [RouteName.Login, RouteName.NotFound]

type RouteLike = { name?: unknown; params: Record<string, unknown> }

// The page on screen belongs to the entry.
export const isEntryActive = (entry: MenuEntry, route: RouteLike) =>
  entry.routes.includes(route.name as RouteName) ||
  (typeof route.params.type === 'string' && entry.types.includes(route.params.type as EventType))

export const entryOfRoute = (route: RouteLike): MenuEntry | undefined =>
  Object.values<MenuEntry>(MENU_ENTRIES).find((entry) => isEntryActive(entry, route))
