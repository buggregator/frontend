import { useDebounceFn } from '@vueuse/core'
import { defineStore, storeToRefs } from 'pinia'
import { shallowRef, watch } from 'vue'
import { REST_API_URL } from '../../lib/io/constants'
import { type EventType, EventTypes, isEventType, type ServerEvent } from '../../types'
import { DEFAULT_PERIOD, useEventsStore } from '../events'
import { useProfileStore } from '../profile'

type KindRow = { kind: string; count: number }

// The server counts the calls under `mcp` and the clients under `mqtt`: the cards in the feed are not among them.
const OWN: string[] = [EventTypes.Mcp, EventTypes.Mqtt]
const isOfFeed = (kind: string): kind is EventType => isEventType(kind) && !OWN.includes(kind)

/**
 * How much of each kind the server has in the chosen project (GET /api/kinds):
 * the browser holds the newest 500 events only. Between two answers it goes on
 * with what comes and goes here.
 */
export const useKindTotals = defineStore('kindTotals', () => {
  const eventsStore = useEventsStore()
  const { activeProjectKey, period, listLoads, clears, eventsCounts } = storeToRefs(eventsStore)
  const { token } = storeToRefs(useProfileStore())
  // null: not known, the server is older or did not answer.
  const stored = shallowRef<ReadonlyMap<string, number> | null>(null)
  const storedFor = shallowRef<string>()

  // With «Undo» on offer the server still has what is gone here.
  const withoutPending = (sums: Map<string, number>, project: string | undefined) => {
    const own = clears.value.filter((clear) => !clear.project || clear.project === project)
    const isCleared = (kind: string) => own.some((clear) => !clear.isByIds && (!clear.type || clear.type === kind))
    // Only favorites stay of a clear, and the browser has all of them.
    for (const kind of sums.keys()) if (isOfFeed(kind) && isCleared(kind)) sums.set(kind, eventsCounts.value(kind))
    for (const { isByIds, ids, before, kind } of own) {
      if (!isByIds) continue
      for (const { uuid, type } of [...before, ...(kind?.extra ?? [])]) {
        const count = sums.get(type)
        if (count && isOfFeed(type) && ids.has(uuid) && !isCleared(type)) sums.set(type, count - 1)
      }
    }
    return sums
  }

  // The answer of the latest call counts (a project switch on the way).
  let lastCall = 0
  const load = async () => {
    const call = ++lastCall
    const project = activeProjectKey.value
    try {
      const res = await fetch(`${REST_API_URL}/api/kinds${project ? `?project=${encodeURIComponent(project)}` : ''}`, {
        headers: { 'X-Auth-Token': token.value }
      })
      // An older server answers with the app's own page.
      const rows: unknown = res.ok ? (await res.json()).data : null
      if (call !== lastCall) return
      if (!Array.isArray(rows)) {
        stored.value = null
        return
      }
      const sums = new Map<string, number>()
      // Every project at once: a row of each.
      for (const { kind, count } of rows as KindRow[]) sums.set(kind, (sums.get(kind) ?? 0) + count)
      stored.value = withoutPending(sums, project)
      storedFor.value = project
    } catch {
      // The last numbers stay.
    }
  }
  const loadSoon = useDebounceFn(load, 1000, { maxWait: 5000 })

  load()
  watch([activeProjectKey, token], load)
  // A list loaded again: after a reconnect, or something was deleted elsewhere.
  watch([listLoads, () => clears.value.length], loadSoon)

  const change = (of: (kind: EventType, count: number) => number) => {
    if (!stored.value) return
    stored.value = new Map(
      [...stored.value].map(([kind, count]) => [kind, isOfFeed(kind) ? Math.max(0, of(kind, count)) : count])
    )
  }
  eventsStore.$onAction(({ name, args, after }) => {
    if (name === 'addList') {
      const came = (args[0] as ServerEvent<unknown>[]).filter(({ uuid }) => !eventsStore.has(uuid))
      if (!came.length || !stored.value) return
      const sums = new Map(stored.value)
      came.filter(({ type }) => isOfFeed(type)).forEach(({ type }) => sums.set(type, (sums.get(type) ?? 0) + 1))
      stored.value = sums
      loadSoon()
    } else if (name === 'removeByIds') {
      const before = eventsCounts.value
      const held = new Map([...(stored.value?.keys() ?? [])].filter(isOfFeed).map((kind) => [kind, before(kind)]))
      after(() => change((kind, count) => count - (held.get(kind) ?? 0) + eventsCounts.value(kind)))
    } else if (name === 'removeByType' || name === 'removeAll') {
      // Only favorites stay, and the browser has all of them.
      after(() => change((kind, count) => (name === 'removeAll' || kind === args[0] ? eventsCounts.value(kind) : count)))
    } else if (name === 'undoClear') after(load)
    // Deleted elsewhere: it may be older than what the browser holds.
    else if (name === 'dropByIds') after(loadSoon)
  }, true)

  // The server counts all there is: of a period the browser knows better.
  const countOf = (type: EventType): number => {
    const known = storedFor.value === activeProjectKey.value ? stored.value : null
    if (!isOfFeed(type)) return known?.get(type) ?? 0
    return known && period.value === DEFAULT_PERIOD ? (known.get(type) ?? 0) : eventsCounts.value(type)
  }
  // What of it stands in the feed.
  const feedCountOf = (type: EventType): number => (isOfFeed(type) ? countOf(type) : eventsCounts.value(type))

  return { stored, countOf, feedCountOf, loadSoon }
})
