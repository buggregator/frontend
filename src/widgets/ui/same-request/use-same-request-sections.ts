import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useRequestContext } from '@/shared/lib/request-context'
import type { EventSection } from '@/shared/ui'
import RelatedCard from './related-card.vue'
import { nearbyRows, tiedRows } from './request-rows'

// No number of seconds: the server looks around the whole request, and a line tells
// its distance from the event.
const GUESS = 'A guess: only the time is close, nothing ties these to the request.'

// «Same request» and, apart from it, «Around the same time», for the side of
// any event's page. Nothing found: no parts.
export const useSameRequestSections = (uuid: MaybeRefOrGetter<string>) => {
  const { anchor, tied, nearby, counts, truncated, error, isLoading, reload } = useRequestContext(() => ({
    uuid: toValue(uuid)
  }))

  const sections = computed<EventSection[]>(() => {
    // Above the plain facts of an error.
    const shared = { component: RelatedCard, place: 'side' as const, before: 'where' }
    const same = { ...shared, id: 'same-request', label: 'Same request' }
    if (error.value) return [{ ...same, props: { title: same.label, error: error.value, busy: isLoading.value, onRetry: reload } }]

    const rows = tiedRows(tied.value, { anchor: anchor.value, counts: counts.value, truncated: truncated.value })
    const guessed = nearbyRows(nearby.value)
    const time = { ...shared, id: 'same-time', label: 'Around the same time' }
    return [
      ...(rows.length ? [{ ...same, props: { title: same.label, rows } }] : []),
      ...(guessed.length ? [{ ...time, props: { title: time.label, hint: GUESS, rows: guessed } }] : [])
    ]
  })

  return { sections }
}
