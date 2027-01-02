import type { RouteLocationRaw } from 'vue-router'
import { RouteName } from '@/shared/types'
import { entryOfRoute, menuEntry, type MenuEntryId } from '../menu'

// Where the registry's entries stand in the menu of «Calm» (design #12459).
export const CALM_OBSERVE: MenuEntryId[] = ['errors', 'traces', 'logs', 'metrics', 'crons', 'llm-calls', 'mcp', 'mqtt', 'checks']
export const CALM_TYPES: MenuEntryId[] = [
  'smtp', 'sms', 'http-dump', 'ray', 'var-dump', 'html', 'plugin', 'monolog',
  'broadcast', 'profiler', 'inspector', 'csp', 'xdebug-trace', 'mock-server', 'xdebug'
]

// Its own words: `short` in the two columns of the menu, `name` in the title
// of the page and the hint. The rest is named by the registry.
const NAMES: Partial<Record<MenuEntryId, { short: string; name: string }>> = {
  smtp: { short: 'Mail', name: 'Mail' },
  'http-dump': { short: 'HTTP', name: 'HTTP' },
  'var-dump': { short: 'Dumps', name: 'Var dump' },
  html: { short: 'HTML', name: 'HTML pages' },
  csp: { short: 'CSP', name: 'CSP reports' },
  'xdebug-trace': { short: 'Fn traces', name: 'Function traces' },
  'mock-server': { short: 'Mock API', name: 'Mock server' }
}
export const calmName = (id: MenuEntryId) => {
  const { label } = menuEntry(id)
  return NAMES[id] ?? { short: label, name: label }
}

type RouteLike = { name?: unknown; params: Record<string, unknown> }

// Pages named by their menu entry, and pages of one thing below such a page.
const LIST_ROUTES: unknown[] = [RouteName.EventList, RouteName.McpEvents, RouteName.Broadcast]
const CHILD_ROUTES: unknown[] = [
  RouteName.EventPage, RouteName.McpEvent, RouteName.SentryExceptionDetail, RouteName.SmtpRules,
  RouteName.ProxyRules, RouteName.ProfilerCompare
]

type Crumb = { label: string; to?: RouteLocationRaw }

export const calmHead = (route: RouteLike, page: { title: string; crumbs: Crumb[] }) => {
  const entry = entryOfRoute(route)
  if (!entry) return page
  const { name } = calmName(entry.id as MenuEntryId)
  if (LIST_ROUTES.includes(route.name)) return { ...page, title: name }
  if (CHILD_ROUTES.includes(route.name)) return { ...page, crumbs: [{ label: name, to: entry.to }] }
  if (entry.id === 'crons' && !page.crumbs.length) return { ...page, title: name }
  return page
}

export type CalmTab = { id: RouteName; label: string; to: RouteLocationRaw; count?: number }
const tab = (id: RouteName, label: string): CalmTab => ({ id, label, to: { name: id } })

// Pages that share one entry of the menu: tabs between them. Beside the title,
// or on the second line.
const SECTIONS: { place: 'title' | 'line'; tabs: CalmTab[] }[] = [
  {
    place: 'title',
    tabs: [tab(RouteName.SentryExceptions, 'Errors'), tab(RouteName.SentryFeedback, 'From users')]
  },
  {
    place: 'title',
    tabs: [
      tab(RouteName.McpTimeline, 'Timeline'), tab(RouteName.McpCalls, 'Calls'),
      tab(RouteName.McpServers, 'Servers'), tab(RouteName.McpTools, 'Tools'),
      tab(RouteName.McpProblems, 'Problems'), tab(RouteName.McpConnect, 'Connect')
    ]
  },
  { place: 'title', tabs: [tab(RouteName.MqttConnections, 'Connections'), tab(RouteName.MqttTopics, 'Topics'), tab(RouteName.MqttConnect, 'Connect')] },
  { place: 'line', tabs: [tab(RouteName.SentryCrons, 'Crons'), tab(RouteName.SentryQueues, 'Queues')] }
]
export const calmSection = (name: unknown, counts: Record<string, number> = {}) => {
  const section = SECTIONS.find(({ tabs }) => tabs.some((t) => t.id === name))
  return section && { ...section, tabs: section.tabs.map((t) => ({ ...t, count: counts[t.id] })) }
}

// What stands beside a list: a button in its header instead of a tab.
type Beside = { to: RouteLocationRaw; label: string; icon: 'filter' | 'plug' }
const rules = (name: RouteName): Beside => ({ to: { name }, label: 'Rules', icon: 'filter' })
const BESIDE: Partial<Record<string, Beside>> = {
  smtp: rules(RouteName.SmtpRules),
  'http-dump': rules(RouteName.ProxyRules),
  plugin: { to: { name: RouteName.Plugins }, label: 'Plugins', icon: 'plug' }
}
export const calmBeside = (route: RouteLike): Beside | undefined => {
  // From the files of plugins back to their cards.
  if (route.name === RouteName.Plugins) return { to: menuEntry('plugin').to, label: 'Cards', icon: 'plug' }
  return route.name === RouteName.EventList ? BESIDE[String(route.params.type)] : undefined
}
