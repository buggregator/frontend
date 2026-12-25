import { DEFAULT_PERIOD, KIND_PAGE, MAX_EVENTS_COUNT, MAX_KIND, type useEventsStore } from '../../stores'
import { type KindLoad, type KindReply, newestOf } from '../../stores/events/kind-list'
import type { ServerEvent } from '../../types'

// The requests behind the list of one kind. Its own chunk: only a list that the
// newest of all kinds do not cover needs it.
type Store = ReturnType<typeof useEventsStore>

// Paused: older ones are no news, newer ones wait with the rest.
export const keepOlder = (store: Store, events: ServerEvent<unknown>[]) => {
  if (!store.keptIds) return
  const kept = new Set(store.keptIds)
  const newest = newestOf(store.allEvents().filter(({ uuid }) => kept.has(uuid)))
  store.keptIds = [...store.keptIds, ...events.filter((e) => (e.timestamp || 0) <= newest).map(({ uuid }) => uuid)]
}

// Opened by a link, older than the list goes: it stands at its end.
export const keepOpened = (store: Store, event: ServerEvent<unknown>) => {
  const isOther = store.kind && store.kind.type !== event.type
  if (event.uuid !== store.openedId || isOther || store.has(event.uuid) || store.isCleared(event)) return
  if (store.filters.length || store.period !== DEFAULT_PERIOD || !store.isOnScreen(event.project)) return

  store.olderIds.add(event.uuid)
  keepOlder(store, [event])
  if (store.kind) store.setExtra([...store.kind.extra, event])
  else {
    store.events.push(event)
    store.countsMap.set(event.type, (store.countsMap.get(event.type) ?? 0) + 1)
    if (store.events.length > MAX_EVENTS_COUNT) store.evict()
  }
}

// null: nothing to ask for.
export const startKindLoad = (store: Store, isOlder: boolean): KindLoad | null => {
  const { kind } = store
  if (!kind) return null
  const events = store.kindEvents
  const isBusy = !!store.kindLoad || kind.state !== 'ready' || store.listFor !== store.listQuestion()
  if (isOlder && (kind.isWhole || isBusy || events.length >= MAX_KIND)) return null

  // Those that stay out of turn do not say how far the list goes.
  const outOfTurn = new Set([...store.lockedIds, store.openedId])
  const to = isOlder ? kind.end : undefined
  // Favorites come first in every answer, and the events of the last moment
  // come again: they are not to fill the page.
  const again = outOfTurn.size
    + store.clears.reduce((n, { ids }) => n + ids.size, 0)
    + (to ? events.filter(({ timestamp }) => timestamp <= to).length : 0)
  store.kindLoad = {
    seq: (store.listLoadSeq += 1),
    type: kind.type,
    question: store.listQuestion(),
    isOlder: !!to,
    limit: again + (to ? Math.min(KIND_PAGE, MAX_KIND - events.length) : Math.max(KIND_PAGE, events.length)),
    to,
    from: to ? kind.from : undefined,
    added: [],
    removed: [],
  }
  if (to) kind.isLoadingOlder = true
  else {
    kind.loadedFor = store.listLoads
    kind.isLoadingOlder = false
    if (!events.length) kind.state = 'loading'
  }
  kind.olderError = ''

  return store.kindLoad
}

// The load, when it is still the one that counts.
export const endKindLoad = (store: Store, seq: number): KindLoad | null => {
  const load = store.kindLoad
  if (load?.seq !== seq) return null
  store.kindLoad = null
  if (store.kind) store.kind.isLoadingOlder = false

  return load.question === store.listQuestion() ? load : null
}

export const applyKindLoad = (store: Store, seq: number, { events, limit, from }: KindReply) => {
  const load = endKindLoad(store, seq)
  const { kind } = store
  if (!load || !kind) return

  // The end of the list went up meanwhile: the answer would leave a hole.
  if (load.isOlder && load.to !== kind.end) return

  const removed = new Set(load.removed)
  const known = new Set(store.allEvents().map(({ uuid }) => uuid))
  const own = events.filter((e) => e.type === kind.type && !removed.has(e.uuid) && !store.isCleared(e))
  const fresh = own.filter(({ uuid }) => !known.has(uuid))
  const newest = kind.state === 'ready' && !load.isOlder ? newestOf(store.kindEvents) : Infinity
  fresh.filter(({ timestamp }) => (timestamp || 0) <= newest).forEach(({ uuid }) => store.olderIds.add(uuid))
  keepOlder(store, fresh)

  const isTypeCleared = store.clears.some((c) =>
    !c.isByIds && (!c.type || c.type === kind.type) && (!c.project || c.project === store.activeProjectKey))
  const inTurn = events.filter((e) => !e.is_pinned && e.timestamp).map((e) => e.timestamp)
  kind.end = inTurn.length ? Math.min(...inTurn) : load.to
  // All known, but the end went down: a server with a low limit, there are more below.
  kind.isWhole = isTypeCleared || events.length < Math.min(load.limit, limit) || (load.isOlder && !fresh.length && kind.end === load.to)
  if (load.isOlder) {
    kind.depth = Math.min(MAX_KIND, Math.max(kind.depth, store.kindEvents.length + fresh.length))
    store.setExtra([...kind.extra, ...fresh])
  } else {
    kind.from = from
    const stays = kind.isWhole ? undefined : store.pastTheEnd(events, removed)?.uuid
    const added = new Set(load.added)
    store.setExtra([...own, ...kind.extra.filter(({ uuid }) => added.has(uuid) || uuid === stays)])
  }
  kind.state = 'ready'
  kind.error = ''
}

export const failKindLoad = (store: Store, seq: number, error: string) => {
  const load = endKindLoad(store, seq)
  if (!load || !store.kind) return
  if (load.isOlder) store.kind.olderError = error
  else Object.assign(store.kind, { state: 'error', error })
}
