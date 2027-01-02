import type { RouteLocationRaw } from 'vue-router'
import { RouteName } from '@/shared/types'

// How the header of today's look writes a page's title, where it differs from
// «Home / … / Title» that hides on a phone. Its own habits, kept as they are:
// they stay out of the pages, which every look shares.
export type TodayHead = {
  // The title stays on a phone.
  keep?: boolean
  // home: only «Home»; title: only the title; heading: the title is the h1;
  // id: the title is an event's id.
  form?: 'home' | 'title' | 'heading' | 'id'
  // A group of the crumbs that is no page.
  group?: string
  // Another title than the page's.
  title?: string
  to?: RouteLocationRaw
  tone?: 'grey' | 'bold'
  // The «/» is as bright as the crumbs.
  brightSeparator?: boolean
  // Crumbs and buttons beside a long title leave a phone.
  long?: boolean
  // The title names one thing: menu variant C writes its tab before it, not
  // in its place.
  own?: boolean
}

const SENTRY: TodayHead = { title: 'Sentry', to: '/sentry/exceptions' }
// A page of one thing: its name is the title.
const ONE: TodayHead = { keep: true, long: true, own: true }
const FEED: TodayHead = { keep: true }

const HEADS: Partial<Record<RouteName, TodayHead>> = {
  [RouteName.Home]: { keep: true, form: 'home' },
  [RouteName.EventList]: FEED,
  [RouteName.McpEvents]: FEED,
  [RouteName.Favorites]: FEED,
  [RouteName.Broadcast]: FEED,
  [RouteName.EventPage]: { form: 'id' },
  [RouteName.McpEvent]: { form: 'id' },
  [RouteName.SentryExceptionDetail]: { form: 'id' },
  [RouteName.MockServer]: { form: 'heading' },
  [RouteName.Xdebug]: { form: 'heading', keep: true },
  [RouteName.Logs]: { keep: true, tone: 'grey' },
  [RouteName.Audit]: { keep: true, tone: 'grey' },
  [RouteName.Traces]: { keep: true, tone: 'bold', group: 'Observe' },
  [RouteName.LlmCalls]: { keep: true, tone: 'bold', brightSeparator: true },
  [RouteName.LlmChat]: { keep: true, long: true },
  [RouteName.McpCalls]: { keep: true },
  [RouteName.McpTimeline]: { keep: true },
  [RouteName.McpServers]: { keep: true },
  [RouteName.McpTools]: { keep: true },
  [RouteName.McpProblems]: { keep: true },
  [RouteName.McpConnect]: { keep: true },
  [RouteName.MqttConnections]: { keep: true },
  [RouteName.MqttTopics]: { keep: true },
  [RouteName.MqttConnect]: { keep: true },
  [RouteName.SmtpRules]: { title: 'Mail', to: '/smtp' },
  [RouteName.ProxyRules]: { title: 'HTTP', to: '/http-dump' },
  [RouteName.SentryExceptions]: SENTRY,
  [RouteName.SentryTraces]: SENTRY,
  [RouteName.SentryTraceDetail]: ONE,
  [RouteName.SentryLogs]: SENTRY,
  [RouteName.SentryMetrics]: SENTRY,
  [RouteName.SentryFeedback]: SENTRY,
  [RouteName.SentryCrons]: SENTRY,
  [RouteName.SentryCronJob]: ONE,
  [RouteName.SentryQueues]: SENTRY,
  [RouteName.SentryQueueJob]: ONE,
  [RouteName.NotFound]: { form: 'title' }
}

// An address no route knows has no name: the «not found» page.
export const todayHead = (name: unknown): TodayHead =>
  name ? (HEADS[name as RouteName] ?? {}) : { form: 'title' }
