import type { RouteLocationRaw } from 'vue-router'
import { GENAI_MODULE, MENU_TOOL_IDS, typePageLink } from '@/shared/constants'
import { EventTypes, RouteName, type EventType } from '@/shared/types'

// Menu variant B (#9246, design #9236 B): the menu by data kind — Errors,
// Traces, Logs, Dumps, Mail… — whatever SDK sent it; the SDK is a «source»
// filter inside the page. Inspector keeps its own entry until the server maps
// it into traces (#9236 open question 3: «later»).
export type KindNavItem = {
  id: string
  label: string
  icon: string
  to: RouteLocationRaw
  // Feed event types behind the kind: its «N new», and the pages that light it.
  types: EventType[]
  // Other pages that light it (detail pages, SDK tabs).
  routes: RouteName[]
  // null: no number (not loaded yet, or nothing arrived).
  count: string | null
  // Nothing of this kind arrived (known): the entry is dimmed.
  empty: boolean
}

export type KindNavGroup = { id: string; title: string; items: KindNavItem[] }

export type KindNavInput = {
  // Event types this server takes.
  available: string[]
  // Settings › Menu: an event type or a MENU_TOOL_IDS value.
  isShown: (id: string) => boolean
  // Errors, Traces, Logs across sources (useKindCounts); null until loaded.
  counts: { errors: number; traces: number; logs: number } | null
  // Events of a type in the feed.
  feedCount: (type: EventType) => number
  mockServer: boolean
  xdebug: boolean
}

const shown = (n: number | null | undefined) => (!n ? null : n > 999 ? '999+' : String(n))
// Server counts not loaded yet: not known to be empty.
const serverKind = (n: number | undefined) => ({ count: shown(n), empty: n === 0 })

// A kind made of feed event types, each its own SDK page.
type FeedKind = { id: string; label: string; icon: string; types: EventType[]; routes?: RouteName[] }

const APP_FEED_KINDS: FeedKind[] = [
  { id: 'profiles', label: 'Profiles', icon: 'profiler', types: [EventTypes.Profiler], routes: [RouteName.ProfilerCompare] },
  { id: 'dumps', label: 'Dumps', icon: 'var-dump', types: [EventTypes.RayDump, EventTypes.VarDump] },
  { id: 'http', label: 'HTTP requests', icon: 'http-dump', types: [EventTypes.HttpDump] },
  { id: 'function-traces', label: 'Function traces', icon: 'call-tree', types: [EventTypes.XdebugTrace] },
  { id: 'html', label: 'HTML pages', icon: 'html-page', types: [EventTypes.Html] },
  { id: 'security', label: 'Security reports', icon: 'shield', types: [EventTypes.Csp] },
  { id: 'inspector', label: 'Inspector', icon: 'inspector', types: [EventTypes.Inspector] }
]

const MESSAGE_KINDS: FeedKind[] = [
  { id: 'mail', label: 'Mail', icon: 'smtp', types: [EventTypes.Smtp] },
  { id: 'sms', label: 'SMS', icon: 'sms', types: [EventTypes.Sms] },
  { id: 'broadcast', label: 'Broadcast', icon: 'broadcast', types: [EventTypes.Broadcast] }
]

// No number: the server counts calls by period only.
const LLM_CALLS: KindNavItem = {
  id: 'llm-calls',
  label: 'LLM calls',
  icon: 'llm',
  to: { name: RouteName.LlmCalls },
  types: [],
  routes: [RouteName.LlmCalls, RouteName.LlmChat],
  count: null,
  empty: false
}

export const kindNav = (input: KindNavInput): KindNavGroup[] => {
  const { available, isShown, counts, feedCount } = input
  const has = (type: EventType) => available.includes(type)
  const sentry = has(EventTypes.Sentry) && isShown(EventTypes.Sentry)

  const feedItem = (kind: FeedKind): KindNavItem | null => {
    const types = kind.types.filter((t) => has(t) && isShown(t))
    if (!types.length) return null
    // Of several sources, the one that has events (the first if none has).
    const opens = types.find((t) => feedCount(t) > 0) ?? types[0]
    return {
      id: kind.id,
      label: kind.label,
      icon: kind.icon,
      to: typePageLink(opens),
      types,
      routes: kind.routes ?? [],
      ...serverKind(types.reduce((n, t) => n + feedCount(t), 0))
    }
  }
  const feedItems = (kinds: FeedKind[]) => kinds.map(feedItem).filter((i): i is KindNavItem => !!i)

  const app: KindNavItem[] = []
  if (sentry) {
    app.push(
      {
        id: 'errors',
        label: 'Errors',
        icon: 'alert',
        to: { name: RouteName.SentryExceptions },
        types: [EventTypes.Sentry],
        routes: [RouteName.SentryExceptions, RouteName.SentryExceptionDetail],
        ...serverKind(counts?.errors)
      },
      {
        id: 'traces',
        label: 'Traces',
        icon: 'trace',
        to: { name: RouteName.Traces },
        types: [],
        routes: [RouteName.Traces, RouteName.SentryTraces, RouteName.SentryTraceDetail],
        ...serverKind(counts?.traces)
      }
    )
  }
  // One stream of Monolog, Sentry and OTel logs (#9258).
  if ((has(EventTypes.Monolog) || has(EventTypes.Sentry)) && isShown(MENU_TOOL_IDS.logs)) {
    app.push({
      id: 'logs',
      label: 'Logs',
      icon: 'logs',
      to: { name: RouteName.Logs },
      types: [],
      routes: [RouteName.Logs, RouteName.SentryLogs],
      ...serverKind(counts?.logs)
    })
  }
  if (available.includes(GENAI_MODULE) && isShown(MENU_TOOL_IDS.llmCalls)) {
    app.push(LLM_CALLS)
  }
  app.push(...feedItems(APP_FEED_KINDS))

  const extras: KindNavItem[] = sentry
    ? [
        {
          id: 'sentry-extras',
          label: 'Metrics, crons, queues, feedback',
          icon: 'sentry',
          to: { name: RouteName.SentryMetrics },
          types: [],
          routes: [
            RouteName.SentryMetrics,
            RouteName.SentryFeedback,
            RouteName.SentryCrons,
            RouteName.SentryCronJob,
            RouteName.SentryQueues,
            RouteName.SentryQueueJob
          ],
          count: null,
          empty: false
        }
      ]
    : []

  const tools: KindNavItem[] = []
  const tool = (id: string, label: string, icon: string, name: RouteName) =>
    tools.push({ id, label, icon, to: { name }, types: [], routes: [name], count: null, empty: false })
  if (input.mockServer && isShown(MENU_TOOL_IDS.mockServer)) {
    tool('mock-server', 'Mock server', 'mock-server', RouteName.MockServer)
  }
  if (input.xdebug && isShown(MENU_TOOL_IDS.xdebug)) tool('xdebug', 'Xdebug', 'bug', RouteName.Xdebug)

  return [
    { id: 'app', title: 'Your app', items: app },
    { id: 'messages', title: 'Messages', items: feedItems(MESSAGE_KINDS) },
    { id: 'sentry-extras', title: 'Sentry extras', items: extras },
    { id: 'tools', title: 'Tools', items: tools }
  ].filter((g) => g.items.length > 0)
}

type RouteLike = { name?: unknown; params: Record<string, unknown> }

// The page on screen belongs to the kind: one of its pages, or a feed list,
// event or SMTP rules page of one of its sources.
export const isKindActive = (item: KindNavItem, route: RouteLike) =>
  item.routes.includes(route.name as RouteName) ||
  (typeof route.params.type === 'string' && item.types.includes(route.params.type as EventType))

// The link's accessible name: the badge and the count are visual only.
export const kindLinkLabel = (item: KindNavItem, fresh: number) =>
  [item.label, fresh > 0 ? `${fresh} new` : '', item.count ?? ''].filter(Boolean).join(', ')
