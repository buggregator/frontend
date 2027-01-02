import type { RouteLocationRaw } from 'vue-router'
import { PAGES_SETTINGS } from '@/shared/constants'
import { eventLink } from '@/shared/lib/event-link'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { formatDuration } from '@/shared/lib/formats/format-duration'
import type { RelatedItem } from '@/shared/lib/request-context'
import { EventTypes, isEventType, RouteName } from '@/shared/types'

// One line of the block: what it is and the way to it.
export type RequestRow = {
  key: string
  // Which tile stands before it.
  type: string
  // The type in words: the tile is only a picture.
  name: string
  title: string
  // Beside the title: how many failed, how far in time.
  note?: string
  // Not for an exception: its tile says it.
  failed?: boolean
  to?: RouteLocationRaw
}

const traceLink = (traceId: string) => ({ name: RouteName.SentryTraceDetail, params: { traceId } })
// The default window of the Logs page is the last hour.
const logsLink = (query: Record<string, string>) => ({
  name: RouteName.Logs,
  query: { ...query, window: 'all' }
})

const TILES: Record<string, string> = {
  exception: EventTypes.Sentry,
  transaction: EventTypes.SentryTrace,
  span: EventTypes.SentryTrace,
  log: EventTypes.Monolog
}

const NAMES: Record<string, string> = {
  exception: 'Error',
  transaction: 'Trace',
  span: 'Trace',
  log: 'Logs',
  mail: 'Mail'
}

const tileOf = ({ type, kind }: RelatedItem) => type || TILES[kind] || kind

const linkOf = ({ type, id, kind, trace_id: traceId, title }: RelatedItem) => {
  if (type === EventTypes.Mcp) return eventLink({ type, uuid: id })
  // By address, not by route name: /broadcast/:id leads to the console.
  if (isEventType(type)) return `/${type}/${id}`
  if (kind === 'log') {
    if (traceId) return logsLink({ trace: traceId })
    // No page of its own: the search finds the line.
    return title ? logsLink({ q: title.split(/\s+/).slice(0, 8).join(' ') }) : undefined
  }
  return traceId ? traceLink(traceId) : undefined
}

const nameOf = (type: string) =>
  PAGES_SETTINGS[type as keyof typeof PAGES_SETTINGS]?.title ?? type

const itemRow = (item: RelatedItem): RequestRow => ({
  key: `${item.kind}:${item.id}`,
  type: tileOf(item),
  name: NAMES[item.kind] ?? nameOf(tileOf(item)),
  title: item.title?.trim() || nameOf(tileOf(item)),
  failed: !!item.is_error && item.kind !== 'exception',
  to: linkOf(item)
})

const byTrace = (items: RelatedItem[]) => {
  const groups = new Map<string, RelatedItem[]>()
  for (const item of items) {
    const id = item.trace_id ?? ''
    groups.set(id, [...(groups.get(id) ?? []), item])
  }
  return [...groups]
}

// The server reads no more lines of a kind.
const READ_AT_MOST = 200

const isTracePart = ({ kind }: RelatedItem) => kind === 'transaction' || kind === 'span'

type Told = { anchor?: RelatedItem | null; counts?: Record<string, number>; truncated?: boolean }

/** What an id ties: errors, the trace, the logs in one line, then the rest as it happened. */
export const tiedRows = (items: RelatedItem[], told: Told = {}): RequestRow[] => {
  const errors = items.filter((i) => i.kind === 'exception')
  const logs = items.filter((i) => i.kind === 'log')
  const rest = items.filter((i) => i.kind !== 'exception' && i.kind !== 'log' && !isTracePart(i))

  const traces = byTrace(items.filter(isTracePart)).map(([id, parts]): RequestRow => {
    // They come by their start: the first request holds the others.
    const root = parts.find((p) => p.kind === 'transaction') ?? parts[0]
    const failed = parts.filter((p) => p.kind === 'span' && p.is_error).length
    return {
      key: `trace:${id}`,
      type: EventTypes.SentryTrace,
      name: NAMES.transaction,
      title: root.title?.trim() || 'Trace',
      note: failed ? `${failed} failed` : undefined,
      failed: parts.some((p) => p.is_error),
      to: id ? traceLink(id) : undefined
    }
  })

  const fromLog = told.anchor?.kind === 'log'
  const groups = byTrace(logs)
  const logRows = groups.map(([id, lines]): RequestRow => {
    if (lines.length === 1 && groups.length === 1) return itemRow(lines[0])
    // The server counts those over its limit too, the event itself among them.
    const all = groups.length === 1 ? (told.counts?.log ?? 0) - (fromLog ? 1 : 0) : 0
    const count = Math.max(lines.length, all)
    const failed = lines.filter((l) => l.is_error).length
    return {
      key: `logs:${id}`,
      type: EventTypes.Monolog,
      name: NAMES.log,
      title: `${count}${told.truncated && count >= READ_AT_MOST ? '+' : ''} ${fromLog ? 'other logs' : 'logs'}`,
      note: failed ? plainCountOf(failed, 'error') : undefined,
      failed: failed > 0,
      to: id ? logsLink({ trace: id }) : undefined
    }
  })

  return [...errors.map(itemRow), ...traces, ...logRows, ...rest.map(itemRow)]
}

const offsetText = (ms: number) => {
  if (!ms) return 'same moment'
  const text = formatDuration(ms, { unit: 'ms', style: 'compact' })
  return `${text} ${ms < 0 ? 'before' : 'after'}`
}

// Events first: a busy server writes logs and requests by the hundred.
const rank = ({ type, kind }: RelatedItem) => (kind === 'log' ? 2 : type ? 0 : 1)

/** What is only close in time: the nearest first, each with its distance. */
export const nearbyRows = (items: RelatedItem[]): RequestRow[] =>
  [...items]
    .sort((a, b) => rank(a) - rank(b) || Math.abs(a.offset_ms) - Math.abs(b.offset_ms))
    .map((item) => ({ ...itemRow(item), note: offsetText(item.offset_ms) }))
