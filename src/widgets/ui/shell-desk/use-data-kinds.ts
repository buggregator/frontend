import { computed } from 'vue'
import { onSentryEvent } from '@/entities/sentry'
import { useEvents } from '@/shared/lib/use-events'
import { useKindTotals } from '@/shared/stores'

// The kinds of data the chosen project has (GET /api/kinds, server #12463).
// null: not known, the server is older or did not answer.
export const useDataKinds = () => {
  const totals = useKindTotals()
  const { events } = useEvents()
  // A kind that just came has its word at once, without asking.
  const live = computed(() => new Set(events.items.value.map(({ type }) => type as string)))
  // Traces, logs and crons are no events of the feed.
  onSentryEvent(() => {
    if (totals.stored) totals.loadSoon()
  }, undefined, { whilePaused: true })

  const kinds = computed<ReadonlySet<string> | null>(() =>
    totals.stored ? new Set([...totals.stored.keys(), ...live.value]) : null
  )
  return { kinds }
}
