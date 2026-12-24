import { storeToRefs } from 'pinia'
import { REST_API_URL } from '@/shared/lib/io'
import { useEventsStore, useProfileStore } from '@/shared/stores'
import type { LogsHistogram } from './log-bars'
import { normalizeLogLine, type LogLine, type LogSource } from './log-line'
import type { LogsFilters } from './logs-filters'

// The server's unified log endpoints (#9258): GET /api/logs, /api/logs/facets
// and /api/logs/histogram take the same filters — source and level as comma
// lists, channel, service, trace_id, search (in the message), project and
// window. Facets and the histogram came later: a server without them answers
// 404, or its web UI (index.html with 200: unknown paths fall through to the
// SPA), and the page goes on without counts or chart.

// Counts per value of each facet; a facet's counts ignore its own pick.
export type LogsFacets = {
  source?: Record<string, number>
  level?: Record<string, number>
  channel?: Record<string, number>
  service?: Record<string, number>
}

export class LogsLoadError extends Error {
  constructor(readonly status: number) {
    super(status ? `The server answered ${status}` : 'The server could not be reached')
    this.name = 'LogsLoadError'
  }
}

export const LOGS_PAGE_SIZE = 200
export const HISTOGRAM_BUCKET = 60

type Narrow = { search?: boolean }

// The query string for these filters; `search: false` leaves out the search
// and every pick (the whole window, for «of N lines»).
export const logsParams = (
  f: LogsFilters,
  project: string | undefined,
  { search = true }: Narrow = {}
) => {
  const params = new URLSearchParams()
  // A trace may cross projects: its lines are shown whichever one is chosen, as
  // on the page of the trace.
  if (project && !f.trace) params.set('project', project)
  // Always sent, «all» too: without it the server applies ui.default_window.
  params.set('window', f.window)
  if (f.trace) params.set('trace_id', f.trace)
  if (search) {
    if (f.sources.length) params.set('source', f.sources.join(','))
    if (f.levels.length) params.set('level', f.levels.join(','))
    if (f.channel) params.set('channel', f.channel)
    if (f.service) params.set('service', f.service)
    if (f.q) params.set('search', f.q)
  }
  return params
}

export type LogsPage = { rows: LogLine[]; total: number }

export const useLogsApi = () => {
  const { token } = storeToRefs(useProfileStore())
  const { activeProjectKey } = storeToRefs(useEventsStore())

  // optional: a 404 or a page that is not JSON is «not on this server», null.
  const get = async <T>(
    path: string,
    params: URLSearchParams,
    optional = false
  ): Promise<T | null> => {
    let res: Response
    try {
      res = await fetch(`${REST_API_URL}${path}?${params}`, {
        headers: { 'X-Auth-Token': token.value }
      })
    } catch {
      throw new LogsLoadError(0)
    }
    if (optional && res.status === 404) return null
    if (!res.ok) throw new LogsLoadError(res.status)
    if (!optional) return (await res.json()) as T
    if (!(res.headers.get('Content-Type') ?? '').includes('json')) return null
    try {
      return (await res.json()) as T
    } catch {
      return null
    }
  }

  // A page of lines, newest first. sources: only these, whatever the filters
  // say (the live refetch of Sentry and OTel lines).
  const list = async (
    f: LogsFilters,
    page = 1,
    { limit = LOGS_PAGE_SIZE, sources }: { limit?: number; sources?: LogSource[] } = {}
  ): Promise<LogsPage> => {
    const params = logsParams(sources ? { ...f, sources } : f, activeProjectKey.value)
    params.set('limit', String(limit))
    if (page > 1) params.set('page', String(page))
    const body = await get<{ data?: unknown; meta?: { total?: number } }>('/api/logs', params)
    const rows = Array.isArray(body?.data)
      ? (body.data as Record<string, unknown>[]).map(normalizeLogLine)
      : []
    return { rows, total: Number(body?.meta?.total) || rows.length }
  }

  // Whether the project has any log at all, whatever the window: «No logs
  // yet» only then.
  const hasAny = async () => {
    const params = new URLSearchParams({ limit: '1', window: 'all' })
    if (activeProjectKey.value) params.set('project', activeProjectKey.value)
    const body = await get<{ data?: unknown[] }>('/api/logs', params)
    return Array.isArray(body?.data) && body.data.length > 0
  }

  const facets = async (f: LogsFilters, narrow: Narrow = {}): Promise<LogsFacets | null> =>
    get<LogsFacets>('/api/logs/facets', logsParams(f, activeProjectKey.value, narrow), true)

  const histogram = async (f: LogsFilters): Promise<LogsHistogram | null> => {
    const params = logsParams(f, activeProjectKey.value)
    params.set('bucket', String(HISTOGRAM_BUCKET))
    const body = await get<Partial<LogsHistogram>>('/api/logs/histogram', params, true)
    if (!body) return null
    return {
      bucket: Number(body.bucket) || HISTOGRAM_BUCKET,
      data: Array.isArray(body.data) ? body.data : []
    }
  }

  return { list, hasAny, facets, histogram }
}
