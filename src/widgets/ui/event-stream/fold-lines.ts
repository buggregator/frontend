import { EventTypes, type EventSummary, type ServerEvent } from '@/shared/types'
import { eventSummary } from '../event-summary'
import type { StreamLine } from './types'

/** A group never takes more rows than this, whatever the request did. */
export const MAX_LINES = 5

const PLURALS: Partial<Record<string, string>> = {
  [EventTypes.Sentry]: 'errors',
  [EventTypes.Monolog]: 'logs',
  [EventTypes.Smtp]: 'mails',
  [EventTypes.Sms]: 'SMS',
  [EventTypes.HttpDump]: 'HTTP calls',
  [EventTypes.VarDump]: 'dumps',
  [EventTypes.RayDump]: 'Ray dumps',
  [EventTypes.Broadcast]: 'broadcasts',
  [EventTypes.Profiler]: 'profiles',
  [EventTypes.Inspector]: 'transactions',
  [EventTypes.XdebugTrace]: 'function traces',
  [EventTypes.Csp]: 'browser reports',
  [EventTypes.Html]: 'HTML pages',
  [EventTypes.Plugin]: 'plugin cards',
  [EventTypes.Mcp]: 'MCP failures',
  [EventTypes.Mqtt]: 'MQTT clients'
}
/** «mails», «HTTP calls»: many of one type. */
export const plural = (type: string) => PLURALS[type] ?? `${type} events`
const num = (n: number) => n.toLocaleString('en-US')
const counted = (n: number, one: string) => `${num(n)} ${one}${n === 1 ? '' : 's'}`

// The failed one is what a person looks for, else the newest.
const targetOf = (events: ServerEvent<unknown>[]) =>
  events.find((e) => eventSummary(e).tone === 'err') ?? events[events.length - 1]

const toneOf = (events: ServerEvent<unknown>[]): EventSummary['tone'] => {
  const tones = events.map((e) => eventSummary(e).tone)
  return tones.includes('err') ? 'err' : tones.includes('warn') ? 'warn' : undefined
}

const line = (events: ServerEvent<unknown>[]): StreamLine => {
  const target = targetOf(events)
  return { id: `l:${events[0].uuid}`, type: target.type, summary: eventSummary(target), events, target, count: events.length }
}

// «6 logs», «18 mails»: many of one type in one row.
const tally = (events: ServerEvent<unknown>[]): StreamLine => {
  const { type } = events[0]
  const target = targetOf(events)
  const tones = events.map((e) => eventSummary(e).tone)
  const errors = tones.filter((t) => t === 'err').length
  const warnings = tones.filter((t) => t === 'warn').length
  const bad = type === EventTypes.Sentry ? [] : [errors && counted(errors, 'error'), warnings && counted(warnings, 'warning')]
  return {
    ...line(events),
    count: 1,
    isTally: true,
    summary: {
      kind: eventSummary(target).kind,
      title: `${num(events.length)} ${plural(type)}`,
      line: bad.filter(Boolean).join(', ') || eventSummary(target).title,
      tone: toneOf(events)
    }
  }
}

const rest = (lines: StreamLine[]): StreamLine => {
  const events = lines.flatMap((l) => l.events)
  return {
    ...line(events),
    count: 1,
    isTally: true,
    summary: {
      kind: 'Others',
      title: `${num(events.length)} more`,
      line: [...new Set(lines.map((l) => l.summary.kind))].join(', '),
      tone: toneOf(events)
    }
  }
}

const sameKey = (event: ServerEvent<unknown>) => {
  if (event.type === EventTypes.Monolog) return event.type
  const { same, title, line: second, state } = eventSummary(event)
  return [event.type, same ?? `${title}\n${second}\n${state ?? ''}`].join('\n')
}

const groupBy = <T>(items: T[], keyOf: (item: T) => string) => {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const key = keyOf(item)
    const group = groups.get(key)
    if (group) group.push(item)
    else groups.set(key, [item])
  }
  return groups
}

// The type with the most rows becomes one row; errors are the last to go.
const foldBiggestType = (lines: StreamLine[]): StreamLine[] | null => {
  const [biggest] = [...groupBy(lines, (l) => l.type)]
    .filter(([, own]) => own.length > 1)
    .sort(([a, x], [b, y]) => Number(a === EventTypes.Sentry) - Number(b === EventTypes.Sentry) || y.length - x.length)
  if (!biggest) return null
  const [type, own] = biggest
  const folded = tally(own.flatMap((l) => l.events))
  return lines.flatMap((l) => (l === own[0] ? [folded] : l.type === type ? [] : [l]))
}

/**
 * The error of a row nobody has opened yet. Equal ones are seen once one of
 * them is; a row that only counts holds different ones.
 */
export const unopenedError = (line: StreamLine, isOpened: (id: string) => boolean) =>
  line.type === EventTypes.Sentry
    ? (line.isTally ? line.events : [line.target]).find((e) => e.type === EventTypes.Sentry && !isOpened(e.uuid))
    : undefined

/** The rows of a group, from its events with the oldest first. */
export const foldLines = (events: ServerEvent<unknown>[]): StreamLine[] => {
  let lines = [...groupBy(events, sameKey).values()].map((own) =>
    own[0].type === EventTypes.Monolog && own.length > 1 ? tally(own) : line(own)
  )
  // What broke first, then as it happened.
  const isError = (l: StreamLine) => l.type === EventTypes.Sentry
  lines = [...lines.filter(isError), ...lines.filter((l) => !isError(l))]

  while (lines.length > MAX_LINES) {
    const fewer = foldBiggestType(lines)
    if (!fewer) return [...lines.slice(0, MAX_LINES - 1), rest(lines.slice(MAX_LINES - 1))]
    lines = fewer
  }
  return lines
}
