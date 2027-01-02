import { toRaw } from 'vue'
import { broadcastSummary } from '@/entities/broadcast'
import { cspSummary } from '@/entities/csp'
import { htmlSummary } from '@/entities/html'
import { httpDumpSummary } from '@/entities/http-dump'
import { inspectorSummary } from '@/entities/inspector'
import { mcpSummary } from '@/entities/mcp-event'
import { monologSummary } from '@/entities/monolog'
import { mqttSummary } from '@/entities/mqtt-event'
import { pluginSummary } from '@/entities/plugin'
import { profilerSummary } from '@/entities/profiler'
import { raySummary } from '@/entities/ray'
import { sentrySummary } from '@/entities/sentry'
import { smsSummary } from '@/entities/sms'
import { smtpSummary } from '@/entities/smtp'
import { varDumpSummary } from '@/entities/var-dump'
import { normalizeXdebugTraceEvent, xdebugTraceSummary } from '@/entities/xdebug-trace'
import { logger } from '@/shared/lib/logger'
import { EventTypes, type EventSummary, type ServerEvent } from '@/shared/types'

type Summarize = (payload: never) => EventSummary

// The types of the feed cards (event-card-mapper): a new type gets a line in both.
export const SUMMARIES: Partial<Record<string, Summarize>> = {
  [EventTypes.Sentry]: sentrySummary,
  [EventTypes.SentryTrace]: sentrySummary,
  [EventTypes.SentryLog]: sentrySummary,
  [EventTypes.Monolog]: monologSummary,
  [EventTypes.VarDump]: varDumpSummary,
  [EventTypes.RayDump]: raySummary,
  [EventTypes.Smtp]: smtpSummary,
  [EventTypes.Profiler]: profilerSummary,
  [EventTypes.Inspector]: inspectorSummary,
  [EventTypes.HttpDump]: httpDumpSummary,
  [EventTypes.Sms]: smsSummary,
  [EventTypes.Broadcast]: broadcastSummary,
  [EventTypes.Csp]: cspSummary,
  [EventTypes.Html]: htmlSummary,
  [EventTypes.Plugin]: pluginSummary,
  [EventTypes.Mcp]: mcpSummary,
  [EventTypes.Mqtt]: mqttSummary
}

const unknown = ({ type }: ServerEvent<unknown>): EventSummary => ({
  kind: type,
  title: type,
  line: 'This version does not know the type'
})

const read = (event: ServerEvent<unknown>): EventSummary => {
  // The server sends it in two shapes, its normalizer knows both.
  if (event.type === EventTypes.XdebugTrace) {
    return xdebugTraceSummary(normalizeXdebugTraceEvent(event as never).payload)
  }
  const summarize = SUMMARIES[event.type]
  return summarize ? summarize(event.payload as never) : unknown(event)
}

// An event updated in place comes as a new object: its summary is read again.
const known = new WeakMap<object, EventSummary>()

/** What a row says about an event. A payload nobody expected costs its row, not the list. */
export const eventSummary = (event: ServerEvent<unknown>): EventSummary => {
  const raw = toRaw(event)
  let summary = known.get(raw)
  if (!summary) {
    try {
      summary = read(raw)
    } catch (error) {
      logger([`Event summary failed: ${raw.type}`, error])
      summary = { kind: raw.type, title: raw.type, line: 'Its content could not be read' }
    }
    known.set(raw, summary)
  }
  return summary
}
