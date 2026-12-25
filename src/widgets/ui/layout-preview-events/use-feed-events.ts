import { refDebounced } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useStickyEvents } from '@/shared/lib/sticky-events'
import { useEvents, useKindList } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import type { PageEventTypes, ServerEvent } from '@/shared/types'

/** What a list of events is asked to show, the same for cards and for rows. */
export type FeedProps = {
  title?: string
  type: PageEventTypes
  favoritesOnly?: boolean
  // A page's own narrowing on top of the type (Sentry exceptions: the level).
  filter?: (event: ServerEvent<unknown>) => boolean
  // What the page says when its filter hides every event, instead of the
  // setup welcome; its action clears the filter (emits `clear-filter`).
  filterEmpty?: { title: string; text?: string; action: string }
}

/** The events of a page: its type, the pause, favorites, the page's filter and the search. */
export const useFeedEvents = (props: FeedProps) => {
  const { events, lockedIds } = useEvents()
  const { searchQuery, keptIds } = storeToRefs(useEventsStore())

  const { items: allEvents, load, hasOlder, loadOlder } = useKindList(() => (props.favoritesOnly ? undefined : props.type))

  // Sticky events (frontend#415) of this page's type, in the order made sticky:
  // in their own block above the feed, not repeated in it. Search, pause and
  // page filters do not hide them: they are kept in sight on purpose.
  const sticky = useStickyEvents()
  const stickyEvents = computed(() => {
    const byId = new Map(allEvents.value.map((e) => [e.uuid, e]))
    return sticky.stickyIds.value
      .map((id) => byId.get(id))
      .filter((e): e is ServerEvent<unknown> => !!e)
  })
  const stickyIdSet = computed(() => new Set(stickyEvents.value.map(({ uuid }) => uuid)))

  const pauseFilteredEvents = computed(() => {
    const feed = allEvents.value.filter(({ uuid }) => !stickyIdSet.value.has(uuid))
    if (!keptIds.value) {
      return feed
    }

    const kept = new Set(keptIds.value)
    return feed.filter(({ uuid }) => kept.has(uuid))
  })

  const debouncedSearch = refDebounced(searchQuery, 150)

  const visibleEvents = computed(() => {
    let result = pauseFilteredEvents.value

    // Favorites mode: show only pinned events (across all types)
    if (props.favoritesOnly) {
      const allEvts = events.items.value
      result = allEvts.filter(
        (e) => lockedIds.items.value.includes(e.uuid) && !stickyIdSet.value.has(e.uuid)
      )
    }

    if (props.filter) {
      result = result.filter(props.filter)
    }

    const query = debouncedSearch.value.toLowerCase().trim()
    if (!query) {
      return result
    }

    return result.filter((event) => {
      if (event.searchable_text) {
        return event.searchable_text.toLowerCase().includes(query)
      }
      return JSON.stringify(event.payload).toLowerCase().includes(query)
    })
  })

  const total = computed(() =>
    props.favoritesOnly
      ? events.items.value.filter(({ uuid }) => lockedIds.items.value.includes(uuid)).length
      : pauseFilteredEvents.value.length + stickyEvents.value.length
  )

  // Of the browser tab. Favorites count the pinned events, search or not, the
  // same number as the page header.
  const pageTitle = computed(() => {
    const count = props.favoritesOnly ? total.value : allEvents.value.length
    return `${props.title || 'Events'}: ${count} | Buggregator`
  })

  // Of the search and the page's filter: they look only through what is here.
  const isNarrowed = computed(() => !!debouncedSearch.value.trim() || !!props.filter)
  const older = computed(() =>
    hasOlder.value ? { isNarrowed: isNarrowed.value, onLoad: loadOlder } : undefined
  )

  return { load, older, pageTitle, stickyEvents, stickyIdSet, visibleEvents, total, debouncedSearch }
}
