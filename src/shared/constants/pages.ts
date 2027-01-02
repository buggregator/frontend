import type { RouteLocationRaw } from 'vue-router'
import { EventTypes, RouteName, type OneOfValues } from "../types";

export const ALL_EVENT_TYPES = 'all-events' as const

export const PAGE_TYPES = {
  ...EventTypes,
  ALL_EVENT_TYPES,
} as const

// The one list of names: the menus, the filter «Type», the keys, the titles and
// the empty pages all say these.
export const PAGES_SETTINGS: { [key in OneOfValues<typeof PAGE_TYPES> ]: { title: string, sidebarTitle: string, iconName: string, eventType: EventTypes | typeof ALL_EVENT_TYPES }} = {
  [PAGE_TYPES.ALL_EVENT_TYPES]: {
    title: 'Home',
    sidebarTitle: 'Home',
    iconName: 'home',
    eventType: ALL_EVENT_TYPES,
  },
  [PAGE_TYPES.Sentry]: {
    title: 'Errors',
    // The menu of today opens all of Sentry with it.
    sidebarTitle: 'Sentry',
    iconName: 'sentry',
    eventType: EventTypes.Sentry,
  },
  [PAGE_TYPES.Profiler]: {
    title: 'Profiler',
    sidebarTitle: 'Profiler',
    iconName: 'profiler',
    eventType: EventTypes.Profiler,
  },
  [PAGE_TYPES.Smtp]: {
    title: 'Mail',
    sidebarTitle: 'Mail',
    iconName: 'smtp',
    eventType: EventTypes.Smtp,
  },
  [PAGE_TYPES.HttpDump]: {
    title: 'HTTP',
    sidebarTitle: 'HTTP',
    iconName: 'http-dump',
    eventType: EventTypes.HttpDump,
  },
  [PAGE_TYPES.Inspector]: {
    title: 'Inspector',
    sidebarTitle: 'Inspector',
    iconName: 'inspector',
    eventType: EventTypes.Inspector,
  },
  [PAGE_TYPES.VarDump]: {
    title: 'Var dump',
    sidebarTitle: 'Var dump',
    iconName: 'var-dump',
    eventType: EventTypes.VarDump,
  },
  [PAGE_TYPES.Monolog]: {
    title: 'Monolog',
    sidebarTitle: 'Monolog',
    iconName: 'monolog',
    eventType: EventTypes.Monolog,
  },
  [PAGE_TYPES.RayDump]: {
    title: 'Ray',
    sidebarTitle: 'Ray',
    iconName: 'ray',
    eventType: EventTypes.RayDump,
  },
  [PAGE_TYPES.Csp]: {
    title: 'CSP reports',
    sidebarTitle: 'CSP reports',
    iconName: 'shield',
    eventType: EventTypes.Csp,
  },
  [PAGE_TYPES.Html]: {
    title: 'HTML pages',
    sidebarTitle: 'HTML pages',
    iconName: 'html-page',
    eventType: EventTypes.Html,
  },
  [PAGE_TYPES.Plugin]: {
    title: 'Plugins',
    sidebarTitle: 'Plugins',
    iconName: 'plug',
    eventType: EventTypes.Plugin,
  },
  [PAGE_TYPES.Mcp]: {
    title: 'MCP',
    sidebarTitle: 'MCP',
    iconName: 'mcp',
    eventType: EventTypes.Mcp,
  },
  [PAGE_TYPES.Mqtt]: {
    title: 'MQTT',
    sidebarTitle: 'MQTT',
    iconName: 'mqtt',
    eventType: EventTypes.Mqtt,
  },
  [PAGE_TYPES.Sms]: {
    title: 'SMS',
    sidebarTitle: 'SMS',
    iconName: 'sms',
    eventType: EventTypes.Sms,
  },
  [PAGE_TYPES.Broadcast]: {
    title: 'Broadcast',
    sidebarTitle: 'Broadcast',
    iconName: 'broadcast',
    eventType: EventTypes.Broadcast,
  },
  [PAGE_TYPES.SentryTrace]: {
    title: 'Sentry Traces',
    sidebarTitle: 'Sentry traces',
    iconName: 'sentry',
    eventType: EventTypes.SentryTrace,
  },
  [PAGE_TYPES.SentryLog]: {
    title: 'Sentry Logs',
    sidebarTitle: 'Sentry logs',
    iconName: 'sentry',
    eventType: EventTypes.SentryLog,
  },
  [PAGE_TYPES.XdebugTrace]: {
    // Of PHP, not distributed traces (Sentry/OTel, #9237).
    title: 'Function traces',
    sidebarTitle: 'Function traces',
    iconName: 'call-tree',
    eventType: EventTypes.XdebugTrace,
  }
}

// Where a type's menu entry leads. Sentry and Broadcast have pages of their
// own; a named EventList link would open the plain feed for them.
export const typePageLink = (type: string): RouteLocationRaw => {
  if (type === EventTypes.Sentry) return '/sentry/exceptions'
  if (type === EventTypes.Broadcast) return '/broadcast'
  // /mcp belongs to the server.
  return { name: type === EventTypes.Mcp ? RouteName.McpEvents : RouteName.EventList, params: { type } }
}

// What an event is called on its card and its page, one thing of it.
const KIND_OF: Partial<Record<string, string>> = {
  [EventTypes.Sentry]: 'Error',
  [EventTypes.Smtp]: 'Mail',
  [EventTypes.HttpDump]: 'HTTP',
  [EventTypes.RayDump]: 'Ray',
  [EventTypes.VarDump]: 'Var dump',
  [EventTypes.Html]: 'HTML page',
  [EventTypes.Plugin]: 'Plugin',
  [EventTypes.Csp]: 'CSP report',
  [EventTypes.XdebugTrace]: 'Function trace'
}

export const eventKind = (type: string): string =>
  KIND_OF[type] ?? PAGES_SETTINGS[type as keyof typeof PAGES_SETTINGS]?.title ?? type
