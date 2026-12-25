import type { ServerEvent } from '@/shared/types'
import { foldLines } from './fold-lines'
import type { StreamGroup } from './types'

type Traced = {
  trace_id?: unknown
  contexts?: { trace?: { trace_id?: unknown } }
  extra?: { trace_id?: unknown } | null
  context?: { trace_id?: unknown } | null
}

/**
 * The trace an event names. The server says it in `trace` of the facets; an
 * older one leaves it out for errors, profiles and logs, whose payload has it.
 */
export const traceIdOf = ({ facets, payload }: ServerEvent<unknown>): string | undefined => {
  const p = (payload ?? {}) as Traced
  const id =
    facets?.trace?.[0] ?? p.trace_id ?? p.contexts?.trace?.trace_id ?? p.extra?.trace_id ?? p.context?.trace_id
  return typeof id === 'string' && id ? id : undefined
}

type Options = {
  // Off on the page of one type: a row per event.
  byTrace?: boolean
  // When each group began, kept between calls: it stays where it stands when
  // its first event leaves the list, or the server updates one in place.
  since?: Map<string, number>
  // In the order given, not by time: the events kept on top.
  isOrdered?: boolean
}

/** The stream, from its events with the newest first. */
export const groupEvents = (
  events: ServerEvent<unknown>[],
  { byTrace = true, since = new Map(), isOrdered }: Options = {}
): StreamGroup[] => {
  const groups = new Map<string, StreamGroup>()
  let near = 0
  for (const event of events) {
    // Some dumps have no time: the one of their neighbour.
    const at = event.timestamp || near
    near = at
    const traceId = traceIdOf(event)
    // One request, one group, also when its parts were sent to several projects:
    // with one project chosen the list has only its events.
    // Not the bare uuid: whoever looks for the row of an event would get the group.
    const key = byTrace && traceId ? `t:${traceId}` : `e:${event.uuid}`
    const group = groups.get(key)
    if (group) {
      group.events.unshift(event)
      group.startedAt = Math.min(group.startedAt, at)
      group.lastAt = Math.max(group.lastAt, at)
    } else {
      groups.set(key, { key, traceId, events: [event], lines: [], startedAt: at, lastAt: at })
    }
  }
  for (const group of groups.values()) {
    group.lines = foldLines(group.events)
    group.startedAt = Math.min(group.startedAt, since.get(group.key) ?? Infinity)
    since.set(group.key, group.startedAt)
  }
  if (isOrdered) return [...groups.values()]
  // Stable: events of one moment keep the order of the feed.
  return [...groups.values()].sort((a, b) => b.startedAt - a.startedAt)
}
