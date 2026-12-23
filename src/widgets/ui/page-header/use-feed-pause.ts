import { computed } from 'vue'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { useEvents } from '@/shared/lib/use-events'
import type { PageEventTypes } from '@/shared/types'

// The pause of a feed page: what is on screen stays, new events are counted.
export const useFeedPause = (type: () => PageEventTypes) => {
  const { events, cachedEvents } = useEvents()

  const allEvents = computed(() =>
    type() === ALL_EVENT_TYPES
      ? events.items.value
      : events.items.value.filter((e) => e.type === type())
  )
  const kept = computed(() => cachedEvents.idsByType.value[type()] ?? [])
  const isPaused = computed(() => kept.value.length > 0)
  const shownCount = computed(() =>
    isPaused.value
      ? allEvents.value.filter(({ uuid }) => kept.value.includes(uuid)).length
      : allEvents.value.length
  )
  const hiddenCount = computed(() => allEvents.value.length - shownCount.value)

  const toggle = () =>
    isPaused.value ? cachedEvents.runUpdatesByType(type()) : cachedEvents.stopUpdatesByType(type())

  return { allEvents, isPaused, shownCount, hiddenCount, toggle }
}
