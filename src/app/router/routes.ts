import type { RouteLocation } from 'vue-router'
import {EventsListPage} from "@/pages/events-list-page";
import {RouteName} from "@/shared/types";
import { sentryTabToKindPage } from './kind-redirects'
import {auth, checkType, requireAuthOn} from "./middlewares";

// The feed is the first screen, so it stays in the main chunk. Every other
// page loads on first visit: Sentry, the profiler and vue-flow are not needed
// to show the feed.
const EventPage = () => import('@/pages/event-page').then((m) => m.EventPage)
const LoginPage = () => import('@/pages/login').then((m) => m.LoginPage)
const MetricsPage = () => import('@/pages/metrics').then((m) => m.MetricsPage)
const MockServerPage = () => import('@/pages/mock-server').then((m) => m.MockServerPage)
// The Rules tab of the SMTP section (#531): its own chunk.
const SmtpRulesPage = () => import('@/pages/smtp-rules').then((m) => m.SmtpRulesPage)
// The Proxy rules tab of HTTP dumps: its own chunk.
const ProxyRulesPage = () => import('@/pages/proxy-rules').then((m) => m.ProxyRulesPage)
// The files behind the cards of plugins: its own chunk.
const PluginsPage = () => import('@/pages/plugins').then((m) => m.PluginsPage)
// The history of tests and linters: its own chunk.
const ChecksPage = () => import('@/pages/checks').then((m) => m.ChecksPage)
const NotFoundPage = () => import('@/pages/not-found').then((m) => m.NotFoundPage)
const ProfilerComparePage = () =>
  import('@/pages/profiler-compare').then((m) => m.ProfilerComparePage)
const SettingsPage = () => import('@/pages/settings').then((m) => m.SettingsPage)
const XdebugPage = () => import('@/pages/xdebug').then((m) => m.XdebugPage)
const LogsPage = () => import('@/pages/logs').then((m) => m.LogsPage)
const TracesPage = () => import('@/pages/traces').then((m) => m.TracesPage)
// Calls to language models (server module genai): its own chunk.
const llmPages = () => import('@/pages/llm-calls')
const LlmCallsPage = () => llmPages().then((m) => m.LlmCallsPage)
const LlmChatPage = () => llmPages().then((m) => m.LlmChatPage)
// Calls of agents to MCP servers (server module mcp-debug): its own chunk.
const mcpPages = () => import('@/pages/mcp-servers')
const McpCallsPage = () => mcpPages().then((m) => m.McpCallsPage)
const McpTimelinePage = () => mcpPages().then((m) => m.McpTimelinePage)
const McpServersPage = () => mcpPages().then((m) => m.McpServersPage)
const McpToolsPage = () => mcpPages().then((m) => m.McpToolsPage)
const McpProblemsPage = () => mcpPages().then((m) => m.McpProblemsPage)
const McpConnectPage = () => mcpPages().then((m) => m.McpConnectPage)
// Talks of apps with an MQTT broker (server module mqtt): its own chunk.
const mqttPages = () => import('@/pages/mqtt')
const MqttConnectionsPage = () => mqttPages().then((m) => m.MqttConnectionsPage)
const MqttTopicsPage = () => mqttPages().then((m) => m.MqttTopicsPage)
const MqttConnectPage = () => mqttPages().then((m) => m.MqttConnectPage)
const AuditPage = () => import('@/pages/audit').then((m) => m.AuditPage)
const BroadcastPage = () => import('@/pages/broadcast').then((m) => m.BroadcastPage)
const sentryPages = () => import('@/pages/sentry')
const SentryLayoutPage = () => sentryPages().then((m) => m.SentryLayoutPage)
const SentryExceptionsPage = () => sentryPages().then((m) => m.SentryExceptionsPage)
const SentryTracesPage = () => sentryPages().then((m) => m.SentryTracesPage)
const SentryTraceDetailPage = () => sentryPages().then((m) => m.SentryTraceDetailPage)
const SentryLogsPage = () => sentryPages().then((m) => m.SentryLogsPage)
// The metric charts: their own chunk, not part of the other Sentry pages.
const SentryMetricsPage = () => import('@/pages/sentry-metrics').then((m) => m.SentryMetricsPage)
const SentryFeedbackPage = () => sentryPages().then((m) => m.SentryFeedbackPage)
const SentryCronsPage = () => sentryPages().then((m) => m.SentryCronsPage)
const SentryCronJobPage = () => sentryPages().then((m) => m.SentryCronJobPage)
const SentryQueuesPage = () => sentryPages().then((m) => m.SentryQueuesPage)
const SentryQueueJobPage = () => sentryPages().then((m) => m.SentryQueueJobPage)

// One object for all: the routes are in the first load of every look.
const forUsers = { middleware: [auth] }

export const routes = [
  {
    path: '/',
    name: RouteName.Home,
    component: EventsListPage,
    meta: forUsers
  },
  {
    path: '/metrics',
    name: RouteName.Metrics,
    component: MetricsPage,
    meta: forUsers
  },
  {
    path: '/sentry/event/:id',
    name: RouteName.SentryExceptionDetail,
    component: EventPage,
    meta: forUsers,
  },
  {
    path: '/sentry',
    component: SentryLayoutPage,
    meta: forUsers,
    children: [
      { path: '', redirect: '/sentry/exceptions' },
      { path: 'exceptions', name: RouteName.SentryExceptions, component: SentryExceptionsPage },
      // Menu variant B opens Traces and Logs with Source: Sentry (#9246).
      { path: 'traces', name: RouteName.SentryTraces, component: SentryTracesPage, beforeEnter: sentryTabToKindPage(RouteName.Traces) },
      { path: 'traces/:traceId', name: RouteName.SentryTraceDetail, component: SentryTraceDetailPage },
      { path: 'logs', name: RouteName.SentryLogs, component: SentryLogsPage, beforeEnter: sentryTabToKindPage(RouteName.Logs) },
      { path: 'metrics', name: RouteName.SentryMetrics, component: SentryMetricsPage },
      { path: 'feedback', name: RouteName.SentryFeedback, component: SentryFeedbackPage },
      { path: 'crons', name: RouteName.SentryCrons, component: SentryCronsPage },
      { path: 'crons/:slug', name: RouteName.SentryCronJob, component: SentryCronJobPage },
      { path: 'queues', name: RouteName.SentryQueues, component: SentryQueuesPage },
      { path: 'queues/:id', name: RouteName.SentryQueueJob, component: SentryQueueJobPage },
      { path: ':id', redirect: (to: RouteLocation) => `/sentry/event/${to.params.id}` },
    ]
  },
  {
    path: '/mock-server',
    name: RouteName.MockServer,
    component: MockServerPage,
    meta: forUsers
  },
  // SMTP mock rules (#531, design A). `type` stays a param so the menu marks
  // SMTP active; the static «rules» ranks it above /:type/:id.
  {
    path: '/:type(smtp)/rules',
    name: RouteName.SmtpRules,
    component: SmtpRulesPage,
    meta: forUsers
  },
  // HTTP proxy rules, placed as the SMTP rules above.
  {
    path: '/:type(http-dump)/rules',
    name: RouteName.ProxyRules,
    component: ProxyRulesPage,
    meta: forUsers
  },
  {
    path: '/plugins',
    name: RouteName.Plugins,
    component: PluginsPage,
    meta: forUsers
  },
  {
    path: '/checks',
    name: RouteName.Checks,
    component: ChecksPage,
    meta: forUsers
  },
  // Monolog records as one stream with search, filters and a chart (#6701).
  {
    path: '/audit',
    name: RouteName.Audit,
    component: AuditPage,
    meta: {
      middleware: [requireAuthOn, auth]
    }
  },
  // Traces from every source, Sentry SDK and OpenTelemetry (#9245).
  {
    path: '/traces',
    name: RouteName.Traces,
    component: TracesPage,
    meta: forUsers
  },
  {
    path: '/llm-calls',
    name: RouteName.LlmCalls,
    component: LlmCallsPage,
    // A link to one call from before there were chats: any of its calls names a chat.
    beforeEnter: (to: RouteLocation) =>
      typeof to.query.call === 'string' && to.query.call
        ? { name: RouteName.LlmChat, params: { chatId: to.query.call }, query: to.query }
        : true,
    meta: forUsers
  },
  {
    path: '/llm-calls/chat/:chatId',
    name: RouteName.LlmChat,
    component: LlmChatPage,
    meta: forUsers
  },
  // Not /mcp: that address and all below it belong to the server.
  {
    path: '/mcp-servers',
    name: RouteName.McpCalls,
    component: McpCallsPage,
    meta: forUsers
  },
  {
    path: '/mcp-servers/timeline',
    name: RouteName.McpTimeline,
    component: McpTimelinePage,
    meta: forUsers
  },
  {
    path: '/mcp-servers/servers',
    name: RouteName.McpServers,
    component: McpServersPage,
    meta: forUsers
  },
  {
    path: '/mcp-servers/tools',
    name: RouteName.McpTools,
    component: McpToolsPage,
    meta: forUsers
  },
  {
    path: '/mcp-servers/problems',
    name: RouteName.McpProblems,
    component: McpProblemsPage,
    meta: forUsers
  },
  {
    path: '/mcp-servers/connect',
    name: RouteName.McpConnect,
    component: McpConnectPage,
    meta: forUsers
  },
  // The failures in the feed. `type` stays a param, as for the rules of SMTP.
  {
    path: '/:type(mcp)-servers/events',
    name: RouteName.McpEvents,
    component: EventsListPage,
    meta: forUsers
  },
  {
    path: '/:type(mcp)-servers/events/:id',
    name: RouteName.McpEvent,
    component: EventPage,
    meta: forUsers
  },
  {
    path: '/mqtt',
    name: RouteName.MqttConnections,
    component: MqttConnectionsPage,
    meta: forUsers
  },
  {
    path: '/mqtt/topics',
    name: RouteName.MqttTopics,
    component: MqttTopicsPage,
    meta: forUsers
  },
  {
    path: '/mqtt/connect',
    name: RouteName.MqttConnect,
    component: MqttConnectPage,
    meta: forUsers
  },
  {
    path: '/logs',
    name: RouteName.Logs,
    component: LogsPage,
    meta: forUsers
  },
  {
    path: '/xdebug',
    name: RouteName.Xdebug,
    component: XdebugPage,
    meta: forUsers
  },
  // The channel console (#6614). `type` stays a param so the menu marks it
  // active; the regex ranks it above /:type.
  {
    path: '/:type(broadcast)',
    name: RouteName.Broadcast,
    component: BroadcastPage,
    meta: forUsers
  },
  // No page per broadcast: a feed card or a link opens the console on it.
  {
    path: '/:type(broadcast)/:id',
    redirect: (to: RouteLocation) => ({ path: '/broadcast', query: { event: to.params.id } })
  },
  {
    path: '/:type',
    name: RouteName.EventList,
    component: EventsListPage,
    meta: {
      middleware: [auth, checkType]
    }
  },
  {
    path: '/profiler/compare',
    name: RouteName.ProfilerCompare,
    component: ProfilerComparePage,
    meta: forUsers
  },
  {
    path: '/:type/:id',
    name: RouteName.EventPage,
    component: EventPage,
    meta: {
      middleware: [auth, checkType]
    }
  },
  {
    path: '/favorites',
    name: RouteName.Favorites,
    component: EventsListPage,
    meta: forUsers
  },
  {
    path: '/404',
    name: RouteName.NotFound,
    component: NotFoundPage,
    meta: forUsers
  },
  {
    path: '/settings',
    name: RouteName.Settings,
    component: SettingsPage,
    meta: forUsers
  },
  {
    path: '/login',
    name: RouteName.Login,
    component: LoginPage,
    meta: forUsers
  },
  // Any other address (three parts and more): the page itself, the address
  // stays in the bar. Shorter unknown ones go to /404 by `checkType`.
  {
    path: '/:rest(.*)*',
    component: NotFoundPage,
    meta: forUsers
  },
]
