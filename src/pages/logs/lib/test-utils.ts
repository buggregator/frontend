import type { Monolog } from '@/entities/monolog'
import type { ServerEvent } from '@/shared/types'
import type { LogLine } from './log-line'

// A Monolog record as it comes over the WebSocket, for the Logs page specs.
export const monologEvent = (
  uuid: string,
  payload: Partial<Monolog> = {},
  over: Partial<ServerEvent<Monolog>> = {}
) =>
  ({
    uuid,
    type: 'monolog',
    project: 'default',
    timestamp: 1795338814,
    payload: {
      message: `line ${uuid}`,
      context: {},
      extra: [],
      level: 200,
      level_name: 'INFO',
      channel: 'app',
      datetime: '2026-11-22T13:00:00+00:00',
      ...payload
    },
    ...over
  }) as ServerEvent<Monolog>

// A row of GET /api/logs: a Monolog line unless `over` says otherwise.
export const logLine = (id: string, over: Partial<LogLine> = {}): LogLine => {
  const source = over.source ?? 'monolog'
  return {
    source,
    id,
    level: 'info',
    level_name: source === 'monolog' ? 'INFO' : 'info',
    body: `line ${id}`,
    channel: source === 'monolog' ? 'app' : '',
    service_name: source === 'monolog' ? '' : 'checkout-api',
    trace_id: '',
    span_id: '',
    timestamp: '2026-11-22T13:00:00.000Z',
    project: 'default',
    attributes: source === 'monolog' ? { context: {}, extra: [] } : {},
    ...over
  }
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  )

// A fake server for /api/logs, /facets and /histogram. Facets come as `base`
// when the request narrows nothing (the «of N lines» call); `noStats`: an
// older server without facets and histogram (404).
export type LogsReply = {
  list?: LogLine[]
  total?: number
  facets?: unknown
  base?: unknown
  histogram?: unknown
  any?: unknown[]
  status?: number
  noStats?: boolean
}

const NARROWING = ['search', 'source', 'level', 'channel', 'service']

export const logsServer = (reply: () => LogsReply) => (url: string) => {
  const u = new URL(url, 'http://x')
  const r = reply()
  if (r.status) return json({}, r.status)
  if (u.pathname.endsWith('/facets') || u.pathname.endsWith('/histogram')) {
    if (r.noStats) return json({ error: 'not found' }, 404)
    if (u.pathname.endsWith('/histogram')) return json(r.histogram ?? { bucket: 60, data: [] })
    const narrowed = NARROWING.some((k) => u.searchParams.has(k))
    return json(narrowed ? (r.facets ?? {}) : (r.base ?? r.facets ?? {}))
  }
  if (u.searchParams.get('limit') === '1') return json({ data: r.any ?? [] })
  const list = r.list ?? []
  return json({ data: list, meta: { total: r.total ?? list.length, page: 1, limit: 200 } })
}
