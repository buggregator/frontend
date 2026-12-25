import { storeToRefs } from 'pinia'
import { REST_API_URL } from '@/shared/lib/io'
import { useEventsStore, useProfileStore } from '@/shared/stores'
import type {
  PaginatedResponse,
  SentryExceptionItem,
  SentryErrorGroup,
  SentryExceptionDetail,
  SentryTrace,
  SentryTraceDetail,
  SentryTraceRelated,
  SentryLog,
  SentryMetric,
  SentryMetricChart,
  SentryMetricName,
  SentryServiceMap,
  SentryServiceMapEdgeTraces,
  SentryCounts,
  SentryFeedback,
  SentrySequence,
  CronMonitor,
  CronCheckIn,
  QueueJob,
  QueueJobDetail,
  QueueSummary,
} from '../types'
import { fromSentryLog, normalizeLogLine, type LogLine, type LogSource } from './log-line'

// A page of a trace's log lines.
export type LogLinesPage = { data: LogLine[]; meta: { total: number } }

const BASE = `${REST_API_URL}/api/sentry`
// Traces from every source (Sentry SDK and OpenTelemetry): the server's
// unified endpoints; /api/sentry/traces* answer the same and stay for older clients.
const TRACES = `${REST_API_URL}/api/traces`

// The trace that was asked for last, one per app.
const SAME_MOMENT_MS = 3000
const lastTrace = new WeakMap<object, { traceId: string; at: number; answer: Promise<SentryTraceDetail> }>()

export const useSentryRequests = () => {
  const { token } = storeToRefs(useProfileStore())
  const store = useEventsStore()
  const { activeProjectKey, period } = storeToRefs(store)
  const headers = () => ({ 'X-Auth-Token': token.value })

  // Every Sentry list takes the selected project and the period (the server
  // stores traces, logs and metrics per project since buggregator/server #365).
  const withProject = (params: Record<string, string> = {}): Record<string, string> => {
    const scoped = { ...params }
    if (activeProjectKey.value && !scoped.project) {
      scoped.project = activeProjectKey.value
    }
    return scoped
  }

  const withScope = (params: Record<string, string> = {}): Record<string, string> => {
    const scoped = withProject(params)
    if (period.value && !scoped.window && !scoped.from && !scoped.to) {
      scoped.window = period.value
    }
    return scoped
  }

  const fetchJSON = async <T>(url: string): Promise<T> => {
    const res = await fetch(url, { headers: headers() })
    if (!res.ok) {
      throw Object.assign(new Error(`Request failed: ${res.status} ${res.statusText}`), { status: res.status })
    }
    return res.json()
  }

  const getExceptions = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<PaginatedResponse<SentryExceptionItem>>(`${BASE}/exceptions${qs ? `?${qs}` : ''}`)
  }

  const getExceptionsGrouped = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams({ ...withScope(params), grouped: 'true' }).toString()
    return fetchJSON<PaginatedResponse<SentryErrorGroup>>(`${BASE}/exceptions?${qs}`)
  }

  const getExceptionDetail = (id: string) =>
    fetchJSON<SentryExceptionDetail>(`${BASE}/exceptions/${id}`)

  const getTraces = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<PaginatedResponse<SentryTrace>>(`${TRACES}${qs ? `?${qs}` : ''}`)
  }

  // Named one by one they need no project and no period: the request of an event
  // may be stored in another project than the event.
  const getTracesByIds = (ids: string[]) => {
    const qs = new URLSearchParams({ ids: ids.join(','), window: 'all' }).toString()
    return fetchJSON<PaginatedResponse<SentryTrace>>(`${TRACES}?${qs}`)
  }

  // No project: a trace can span several projects, and with ?project the
  // server answers 404 when the trace has no transaction in that project.
  const getTraceDetail = (traceId: string) => {
    const answer = fetchJSON<SentryTraceDetail>(`${TRACES}/${traceId}`)
    const asked = { traceId, at: Date.now(), answer }
    lastTrace.set(store, asked)
    answer.catch(() => lastTrace.get(store) === asked && lastTrace.delete(store))
    return answer
  }
  // For the first look: the page of an error and the request around it want the
  // same trace at the same moment.
  const getTraceDetailOnce = (traceId: string) => {
    const last = lastTrace.get(store)
    return last?.traceId === traceId && Date.now() - last.at < SAME_MOMENT_MS ? last.answer : getTraceDetail(traceId)
  }

  // A trace's exceptions and logs (server#541), in the selected project. An
  // older server has no such route: the SPA answers it with HTML, read as
  // «nothing known» (null), not as an error.
  const getTraceRelated = async (traceId: string): Promise<SentryTraceRelated | null> => {
    const qs = new URLSearchParams(withProject()).toString()
    const res = await fetch(`${TRACES}/${encodeURIComponent(traceId)}/related${qs ? `?${qs}` : ''}`, {
      headers: headers()
    })
    if (res.status === 404) return null
    if (!res.ok) {
      throw Object.assign(new Error(`Request failed: ${res.status} ${res.statusText}`), { status: res.status })
    }
    if (!(res.headers.get('content-type') ?? '').includes('json')) return null
    return res.json()
  }

  const getLogs = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<PaginatedResponse<SentryLog>>(`${BASE}/logs${qs ? `?${qs}` : ''}`)
  }

  // A trace's logs from every source — Monolog, Sentry and OpenTelemetry — off
  // the unified stream GET /api/logs (#9258), as the trace's related_log_count
  // counts them; newest first. No project and no header period, as for the
  // trace detail whose related_log_count names the tab (#6533 related-logs).
  // With a span: that span's logs only (server#543, #9279; Monolog lines carry
  // no span, so none of them). `sources` narrows the stream (the timeline takes
  // Monolog from the events). A server before /api/logs answers 404 or its web
  // UI (HTML): the Sentry and OTel logs of /api/sentry/logs then, as before.
  const getTraceLogs = async (
    traceId: string,
    page: number,
    spanId?: string,
    sources?: LogSource[]
  ): Promise<LogLinesPage> => {
    const params = new URLSearchParams({
      trace_id: traceId,
      ...(spanId ? { span_id: spanId } : {}),
      ...(sources?.length ? { source: sources.join(',') } : {}),
      page: String(page)
    })
    const res = await fetch(`${REST_API_URL}/api/logs?${params}`, { headers: headers() })
    if (res.ok && (res.headers.get('content-type') ?? '').includes('json')) {
      const body = (await res.json()) as { data?: unknown; meta?: { total?: number } }
      const data = Array.isArray(body.data)
        ? (body.data as Record<string, unknown>[]).map(normalizeLogLine)
        : []
      return { data, meta: { total: Number(body.meta?.total) || data.length } }
    }
    if (res.ok || res.status === 404) {
      params.delete('source')
      const old = await fetchJSON<PaginatedResponse<SentryLog>>(`${BASE}/logs?${params}`)
      return { data: old.data.map(fromSentryLog), meta: { total: old.meta.total } }
    }
    throw Object.assign(new Error(`Request failed: ${res.status} ${res.statusText}`), { status: res.status })
  }

  const getMetrics = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<PaginatedResponse<SentryMetric>>(`${BASE}/metrics${qs ? `?${qs}` : ''}`)
  }

  // Every metric of the project and period with its attributes (server#566).
  const getMetricNames = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<{ data: SentryMetricName[] }>(`${BASE}/metrics/names?${qs}`)
  }

  // Chart lines of up to 100 metrics; a name with no points is left out.
  const getMetricCharts = (names: string[], params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params))
    for (const name of names) qs.append('name', name)
    return fetchJSON<{ metrics: SentryMetricChart[] }>(`${BASE}/metrics/series?${qs}`)
  }

  // A trace's calls in time order; no project, as for the trace detail.
  const getTraceSequence = (traceId: string) =>
    fetchJSON<SentrySequence>(`${BASE}/traces/${traceId}/sequence`)

  // Services and the calls between them over the header period (#6533 B).
  const getServiceMap = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<SentryServiceMap>(`${BASE}/service-map${qs ? `?${qs}` : ''}`)
  }

  // Traces through one edge of the map, errors first; same scope as the map.
  const getServiceMapEdge = (params: { source: string; target: string; op_type?: string; limit?: string; offset?: string }) => {
    const qs = new URLSearchParams(withScope({ ...params })).toString()
    return fetchJSON<SentryServiceMapEdgeTraces>(`${BASE}/service-map/edge?${qs}`)
  }

  // All feedback in the project and period, newest first (#6604).
  const getFeedback = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<PaginatedResponse<SentryFeedback>>(`${BASE}/feedback${qs ? `?${qs}` : ''}`)
  }

  // One error's feedback: no project or period, as for the error itself.
  const getEventFeedback = (eventId: string) =>
    fetchJSON<PaginatedResponse<SentryFeedback>>(
      `${BASE}/feedback?${new URLSearchParams({ event_id: eventId, limit: '50' }).toString()}`
    )

  // Cron monitors of the project with their recent runs (#6617). Not in a
  // period: a monitor lives until it is deleted.
  const getCronMonitors = (project = '') => {
    const qs = new URLSearchParams(withProject(project ? { project } : {})).toString()
    return fetchJSON<{ data: CronMonitor[] }>(`${REST_API_URL}/api/crons${qs ? `?${qs}` : ''}`)
  }

  // One monitor's runs, newest first; 404 for a slug the project has not.
  const getCronCheckIns = (slug: string, params: { project: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams({
      project: params.project,
      page: String(params.page ?? 1),
      limit: String(params.limit ?? 50)
    }).toString()
    return fetchJSON<PaginatedResponse<CronCheckIn>>(
      `${REST_API_URL}/api/crons/${encodeURIComponent(slug)}/checkins?${qs}`
    )
  }

  // Queue jobs of the project and period, newest last attempt first (#6713).
  // Filters: queue, job (class), status = ok | failed | retried.
  const getQueueJobs = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<PaginatedResponse<QueueJob>>(`${BASE}/queues/jobs${qs ? `?${qs}` : ''}`)
  }

  // Totals and queues of the period; 404 on a server older than #493.
  const getQueueSummary = (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(withScope(params)).toString()
    return fetchJSON<QueueSummary>(`${BASE}/queues/summary${qs ? `?${qs}` : ''}`)
  }

  // One job with its attempts. No project or period, as for a trace: the id
  // is the message id, and a link from another project must still open.
  const getQueueJob = (id: string) =>
    fetchJSON<QueueJobDetail>(`${BASE}/queues/jobs/${encodeURIComponent(id)}`)

  // Which of these traces the server has stored (a transaction of it) (#9251), at most 200.
  // project: the one the ids were asked for (a switch may come before the answer).
  const getKnownTraces = (ids: string[], project = '') => {
    const params: Record<string, string> = { ids: ids.join(',') }
    if (project) params.project = project
    const qs = new URLSearchParams(withProject(params)).toString()
    return fetchJSON<{ known: string[] }>(`${TRACES}/known?${qs}`)
  }

  // The badges label the lists, so they take the same scope.
  const getCounts = () => {
    const qs = new URLSearchParams(withScope()).toString()
    return fetchJSON<SentryCounts>(`${BASE}/counts${qs ? `?${qs}` : ''}`)
  }

  return {
    getExceptions,
    getExceptionsGrouped,
    getExceptionDetail,
    getTraces,
    getTracesByIds,
    getKnownTraces,
    getTraceDetail,
    getTraceDetailOnce,
    getTraceRelated,
    getLogs,
    getTraceLogs,
    getMetrics,
    getMetricNames,
    getMetricCharts,
    getServiceMap,
    getServiceMapEdge,
    getTraceSequence,
    getCounts,
    getFeedback,
    getEventFeedback,
    getCronMonitors,
    getCronCheckIns,
    getQueueJobs,
    getQueueSummary,
    getQueueJob,
  }
}
