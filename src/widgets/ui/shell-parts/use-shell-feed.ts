import { storeToRefs } from 'pinia'
import { watch } from 'vue'
import { filtersKey } from '@/shared/lib/feed-filters'
import { useEvents } from '@/shared/lib/use-events'
import { useEventsStore } from '@/shared/stores'
import { setStoredSearch } from '@/shared/stores/events/local-storage-actions'

// Every shell keeps the feed of the chosen project loaded, whatever page it
// shows: the menu counts from it.
export const useShellFeed = () => {
  const { activeProjectKey, period, filters, searchQuery } = storeToRefs(useEventsStore())
  const { events } = useEvents()

  // The period and the feed filters are inputs of the query just like the
  // project: when any of them changes, the feed is fetched again.
  //
  // The getter returns a string rather than an array: an array is a fresh object
  // every time and watch would compare it by reference, so re-setting the same
  // project (when the project list refreshes, say) would refetch the whole feed —
  // which is visible as a flicker.
  watch(
    () => `${activeProjectKey.value ?? ''}|${period.value}|${filtersKey(filters.value)}`,
    () => {
      events.getAll()
    },
    { immediate: true }
  )

  // Here, not with the filters of a list: Broadcast has the same search field.
  // Not in the address: a link is not to carry what somebody typed.
  watch(searchQuery, setStoredSearch)
}
