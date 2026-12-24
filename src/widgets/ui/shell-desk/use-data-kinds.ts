import { useDebounceFn } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, onMounted, shallowRef, watch } from 'vue'
import { onSentryEvent } from '@/entities/sentry'
import { REST_API_URL } from '@/shared/lib/io'
import { useEvents } from '@/shared/lib/use-events'
import { useEventsStore, useProfileStore } from '@/shared/stores'

type KindRow = { kind: string; count: number }

// The kinds of data the chosen project has (GET /api/kinds, server #12463).
// null: not known, the server is older or did not answer.
export const useDataKinds = () => {
  const { token } = storeToRefs(useProfileStore())
  const { activeProjectKey } = storeToRefs(useEventsStore())
  const { events } = useEvents()
  const stored = shallowRef<ReadonlySet<string> | null>(null)

  // The answer of the latest call counts (a project switch on the way).
  let lastCall = 0
  const load = async () => {
    const call = ++lastCall
    const query = activeProjectKey.value ? `?project=${encodeURIComponent(activeProjectKey.value)}` : ''
    try {
      const res = await fetch(`${REST_API_URL}/api/kinds${query}`, {
        headers: { 'X-Auth-Token': token.value }
      })
      // An older server answers with the app's own page.
      const rows: unknown = res.ok ? (await res.json()).data : null
      if (call !== lastCall) return
      stored.value = Array.isArray(rows) ? new Set((rows as KindRow[]).map(({ kind }) => kind)) : null
    } catch {
      if (call === lastCall && !stored.value) stored.value = null
    }
  }
  const loadSoon = useDebounceFn(load, 1000, { maxWait: 5000 })

  onMounted(load)
  watch([activeProjectKey, token], load)
  // A kind that just came has its word at once, without asking.
  const live = computed(() => new Set(events.items.value.map(({ type }) => type as string)))
  onSentryEvent(() => {
    if (stored.value) loadSoon()
  }, ['error', 'trace', 'log'], { whilePaused: true })

  const kinds = computed<ReadonlySet<string> | null>(() =>
    stored.value ? new Set([...stored.value, ...live.value]) : null
  )
  return { kinds }
}
