import { monologLevelKey, monologTraceId, type Monolog } from '@/entities/monolog'
import { toLogLevel, type LogLine } from '@/entities/sentry/lib'
import type { ServerEvent } from '@/shared/types'

// The line model lives with the Sentry entity, which a trace's «Related logs»
// share (entities/sentry/lib/log-line.ts); the Logs page reads it from here.
export {
  LOG_LEVELS,
  LOG_SOURCES,
  SOURCE_LABELS,
  SOURCE_SHORT,
  attributeEntries,
  isErrorLevel,
  isLogSource,
  logClock,
  logKey,
  logLevelLabel,
  logLineText,
  monologParts,
  normalizeLogLine,
  toLogLevel,
  type LogLevel,
  type LogLine,
  type LogSource
} from '@/entities/sentry/lib'

// A Monolog record that came over the WebSocket, as /api/logs would list it:
// the time is when the server received it, as there.
export const fromMonologEvent = (event: ServerEvent<Monolog>): LogLine => {
  const p = event.payload
  const seconds = Number(event.timestamp)
  return {
    source: 'monolog',
    id: String(event.uuid),
    level: toLogLevel(monologLevelKey(p.level, p.level_name)) ?? 'info',
    level_name: p.level_name ?? '',
    body: p.message ?? '',
    channel: p.channel ?? '',
    service_name: '',
    trace_id: monologTraceId(p) ?? '',
    span_id: '',
    timestamp: new Date(Number.isFinite(seconds) ? seconds * 1000 : Date.now()).toISOString(),
    project: event.project ?? '',
    attributes: { context: p.context, extra: p.extra }
  }
}

// A line's time in ms for ordering; a line without a readable time counts as
// the newest, so it stays on top as a live line always did.
const timeOf = (line: Pick<LogLine, 'timestamp'>) => {
  const ms = Date.parse(line.timestamp)
  return Number.isNaN(ms) ? Infinity : ms
}

// New lines put into a list that is newest first, each where its time
// belongs: Monolog lines come over the WebSocket at once, Sentry and OTel
// lines on a later notice, so a new line can be older than one on screen.
// `fresh` is in arrival order (oldest first). Equal times: the line that came
// later goes above, as on top before; the list's own order never changes.
export const insertByTime = (rows: LogLine[], fresh: LogLine[]): LogLine[] => {
  const incoming = fresh
    .map((line, i) => ({ line, i, t: timeOf(line) }))
    .sort((a, b) => (a.t === b.t ? b.i - a.i : a.t > b.t ? -1 : 1))
  const out: LogLine[] = []
  let at = 0
  for (const { line, t } of incoming) {
    while (at < rows.length && timeOf(rows[at]) > t) out.push(rows[at++])
    out.push(line)
  }
  for (; at < rows.length; at++) out.push(rows[at])
  return out
}

