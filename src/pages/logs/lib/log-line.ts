import { monologLevelKey, monologTraceId, type Monolog } from '@/entities/monolog'
import type { ServerEvent } from '@/shared/types'

// One line of the unified log stream (GET /api/logs, #9258): a Monolog
// record, a Sentry log or an OpenTelemetry log, with one level vocabulary.
export const LOG_SOURCES = ['monolog', 'sentry', 'otel'] as const
export type LogSource = (typeof LOG_SOURCES)[number]

export const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const
export type LogLevel = (typeof LOG_LEVELS)[number]

export type LogLine = {
  source: LogSource
  // Monolog: the event uuid; Sentry and OTel: the stored log's id.
  id: string
  level: LogLevel
  // The level as the app sent it (Monolog's WARNING, OTel's severity text).
  level_name: string
  body: string
  // Monolog only.
  channel: string
  // Sentry and OTel only.
  service_name: string
  trace_id: string
  span_id: string
  // ISO, UTC, with milliseconds.
  timestamp: string
  project: string
  // Monolog: { context, extra }; Sentry and OTel: their attributes.
  attributes: unknown
}

export const SOURCE_LABELS: Record<LogSource, string> = {
  monolog: 'Monolog',
  sentry: 'Sentry',
  otel: 'OpenTelemetry'
}
// The row's small label.
export const SOURCE_SHORT: Record<LogSource, string> = {
  monolog: 'Monolog',
  sentry: 'Sentry',
  otel: 'OTel'
}

// Lines of different sources may share an id: the key is both.
export const logKey = (line: Pick<LogLine, 'source' | 'id'>) => `${line.source}:${line.id}`

// Monolog's own level names, as the server maps them.
const MONOLOG_LEVELS: Record<string, LogLevel> = {
  warning: 'warn',
  notice: 'info',
  critical: 'fatal',
  alert: 'fatal',
  emergency: 'fatal'
}

// A level of the shared vocabulary for a name, old Monolog names too; null
// for one it does not know.
export const toLogLevel = (name: string): LogLevel | null => {
  const key = name.trim().toLowerCase()
  if ((LOG_LEVELS as readonly string[]).includes(key)) return key as LogLevel
  return MONOLOG_LEVELS[key] ?? null
}

export const isLogSource = (value: string): value is LogSource =>
  (LOG_SOURCES as readonly string[]).includes(value)

// Error and fatal: red. Warn: amber.
export const isErrorLevel = (level: string) => level === 'error' || level === 'fatal'

export const logLevelLabel = (level: string) => level.charAt(0).toUpperCase() + level.slice(1)

const str = (value: unknown) =>
  typeof value === 'string' ? value : value == null ? '' : String(value)

// A row of /api/logs, with every field there and a level of the vocabulary.
export const normalizeLogLine = (raw: Record<string, unknown>): LogLine => {
  const source = str(raw.source)
  return {
    source: isLogSource(source) ? source : 'otel',
    id: str(raw.id),
    level: toLogLevel(str(raw.level)) ?? 'info',
    level_name: str(raw.level_name),
    body: str(raw.body),
    channel: str(raw.channel),
    service_name: str(raw.service_name),
    trace_id: str(raw.trace_id),
    span_id: str(raw.span_id),
    timestamp: str(raw.timestamp),
    project: str(raw.project),
    attributes: raw.attributes ?? null
  }
}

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

const pad = (n: number, size = 2) => String(n).padStart(size, '0')

// 14:02:11.482, local time.
export const logClock = (timestamp: string): string => {
  const ms = Date.parse(timestamp)
  if (Number.isNaN(ms)) return '--:--:--.---'
  const d = new Date(ms)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`
}

type Bag = Record<string, unknown>
const asBag = (value: unknown): Bag =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Bag) : {}

// Monolog's context and extra out of a Monolog line's attributes.
export const monologParts = (line: LogLine): { context: Bag; extra: Bag } => {
  const a = asBag(line.attributes)
  return { context: asBag(a.context), extra: asBag(a.extra) }
}

// A Sentry or OTel attribute as text: typed values ({ value, type }) give
// their value; objects and lists are written as JSON.
const attributeText = (value: unknown): string => {
  const typed = asBag(value)
  if ('value' in typed && 'type' in typed) return attributeText(typed.value)
  if (value == null) return ''
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

// The attributes of a Sentry or OTel line as key/value pairs, by key.
export const attributeEntries = (attributes: unknown): [string, string][] =>
  Object.entries(asBag(attributes))
    .map(([key, value]): [string, string] => [key, attributeText(value)])
    .sort(([a], [b]) => a.localeCompare(b))

const json = (value: unknown) => {
  const bag = asBag(value)
  return Object.keys(bag).length ? ` ${JSON.stringify(bag)}` : ''
}

// The line as text, for «Copy line»: Monolog as its LineFormatter writes it,
// the others alike with the service in place of the channel.
export const logLineText = (line: LogLine): string => {
  const name = (line.level_name || line.level).toUpperCase()
  const head = `[${line.timestamp}] ${line.channel || line.service_name || line.source}.${name}: ${line.body}`
  if (line.source === 'monolog') {
    const { context, extra } = monologParts(line)
    return `${head}${json(context)}${json(extra)}`
  }
  return `${head}${json(line.attributes)}`
}
