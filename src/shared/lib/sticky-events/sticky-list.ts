import type { EventId } from '../../types'

// Sticky events (frontend#415): ids in the order they were made sticky, the
// oldest first. Pure helpers; useStickyEvents keeps the list.

export const STICKY_LIMIT_DEFAULT = 3
export const STICKY_LIMIT_MIN = 1
export const STICKY_LIMIT_MAX = 20

// Ids of events that are gone (cleared, deleted, another project) stay stored
// up to this many, so a project switch does not lose them.
export const STICKY_STORED_MAX = 100

export const clampStickyLimit = (n: number): number =>
  Number.isFinite(n) ? Math.min(STICKY_LIMIT_MAX, Math.max(STICKY_LIMIT_MIN, Math.round(n))) : STICKY_LIMIT_DEFAULT

// Two meanings: «on top» is this list, «favorites» is the pin of the API
// (is_pinned). Notice when a sticky event leaves favorites: it stays on top, but Clear removes it.
export const UNFAVORITED_STICKY = 'Removed from favorites: still on top, but Clear will remove it'

export type StickResult = { ids: EventId[]; released: EventId[] } | 'full'

// Adds `id` at the end. `present` are the sticky ids whose events are in the
// feed now: only they count against the limit. A person is refused past the
// limit ('full'); the server's is_sticky releases the oldest present ones.
export const stickId = (
  ids: EventId[],
  id: EventId,
  present: EventId[],
  limit: number,
  mode: 'person' | 'server'
): StickResult => {
  if (ids.includes(id)) return { ids, released: [] }

  const live = present.filter((p) => ids.includes(p))
  const over = live.length + 1 - limit
  if (over > 0 && mode === 'person') return 'full'

  const released = over > 0 ? live.slice(0, over) : []
  const next = [...ids.filter((x) => !released.includes(x)), id]
  return { ids: next.slice(-STICKY_STORED_MAX), released }
}

// A lowered limit: the oldest sticky events in the feed are released until
// the rest fit. Ids not in the feed stay, as in stickId.
export const fitToLimit = (
  ids: EventId[],
  present: EventId[],
  limit: number
): { ids: EventId[]; released: EventId[] } => {
  const live = present.filter((p) => ids.includes(p))
  const released = live.slice(0, Math.max(0, live.length - limit))
  return { ids: ids.filter((x) => !released.includes(x)), released }
}

export const unstickId = (ids: EventId[], id: EventId): EventId[] => ids.filter((x) => x !== id)

// The server may say an event is sticky on the event or in its payload.
export const saysSticky = (event: { is_sticky?: unknown; payload?: unknown }): boolean =>
  event.is_sticky === true ||
  (typeof event.payload === 'object' &&
    event.payload !== null &&
    (event.payload as { is_sticky?: unknown }).is_sticky === true)
