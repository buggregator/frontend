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
