import type { EventId, EventType, ServerEvent } from '../../types'

type Event = ServerEvent<unknown>

// One page of a kind, and the most of them a list holds: memory is not to grow
// for as long as somebody scrolls.
export const KIND_PAGE = 500
export const MAX_KIND = 5000

/**
 * The list of one kind on screen. Its newest events are among the newest of all
 * kinds (`store.events`); the ones that did not fit in there are here.
 */
export type KindList = {
  type: EventType
  // Newest first, none of them in `store.events`.
  extra: Event[]
  // How many of the kind may stay; each page of older ones raises it.
  depth: number
  // The server has no older ones.
  isWhole: boolean
  // The list has all of the kind down to this time.
  end?: number
  // The start of the chosen period, as the server told it.
  from?: number
  state: 'loading' | 'ready' | 'error'
  error: string
  isLoadingOlder: boolean
  olderError: string
  // `store.listLoads` it was loaded after.
  loadedFor: number
}

export type KindReply = { events: Event[]; limit: number; from?: number }

// A request in flight, and what changed here since it started.
export type KindLoad = {
  seq: number
  type: EventType
  question: string
  isOlder: boolean
  limit: number
  to?: number
  from?: number
  added: EventId[]
  removed: EventId[]
}

export const byTime = (events: Event[]): Event[] =>
  [...events].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))

export const newestOf = (events: Event[]): number =>
  events.reduce((max, { timestamp }) => Math.max(max, timestamp || 0), 0)

/**
 * `own`, the ones among the newest of all, then `extra`. The end of `own` may be
 * older than some of `extra` (an old favorite, the open event): those go where
 * their time puts them, the rest keeps its order.
 */
export const mergeKind = (own: Event[], extra: Event[]): Event[] => {
  if (!extra.length) return own
  let at = own.length
  while (at > 0 && (own[at - 1].timestamp || 0) < (extra[0].timestamp || 0)) at--
  return [...own.slice(0, at), ...byTime([...own.slice(at), ...extra])]
}
