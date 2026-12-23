import { storeToRefs } from 'pinia'
import { computed, ref, watch, type Ref } from 'vue'
import { useEventsRequests } from '@/shared/lib/io'
import { DEFAULT_PERIOD, useEventsStore } from '@/shared/stores'

// Whether Home shows the channel panel (#6012): only while the project has no
// event at all. A period or a search that hides events keeps the usual page.
// Once shown it stays while the person is on it, so the page does not swap
// under the cursor when the first event comes; `openList` leaves it.
// After Clear (the list was on screen with events) the panel is only a pause:
// the next event brings the list back (server#533).
export const useEmptyHome = (
  isHome: Ref<boolean>,
  hasAny: () => Promise<boolean> = () => useEventsRequests().hasAny()
) => {
  const { events, listState, searchQuery, filters, period, activeProjectKey } =
    storeToRefs(useEventsStore())

  const listEmpty = computed(
    () =>
      listState.value === 'ready' &&
      events.value.length === 0 &&
      !searchQuery.value.trim() &&
      !filters.value.length
  )

  // A narrowed period: ask the server whether older events exist.
  const noneAtAll = ref<boolean | null>(null)
  watch(
    () => [listEmpty.value, period.value, activeProjectKey.value] as const,
    ([empty, p, project]) => {
      noneAtAll.value = null
      if (!empty || p === DEFAULT_PERIOD) return
      hasAny()
        .then((any) => {
          if (period.value === p && activeProjectKey.value === project) noneAtAll.value = !any
        })
        .catch(() => {
          // Unknown: keep the usual page.
        })
    },
    { immediate: true }
  )

  const isEmpty = computed(
    () => listEmpty.value && (period.value === DEFAULT_PERIOD || noneAtAll.value === true)
  )

  const show = ref(false)
  // The loaded list was on screen with events since the last decision (on a
  // project switch the old events stay while the new list loads).
  let listSeen = false
  let afterClear = false
  watch(
    () => isHome.value && isEmpty.value,
    (empty) => {
      if (!empty || show.value) return
      afterClear = listSeen
      show.value = true
    },
    { immediate: true }
  )
  watch(
    () => listState.value === 'ready' && events.value.length > 0,
    (any) => {
      if (!any) return
      if (show.value && afterClear) show.value = false
      if (!show.value) listSeen = true
    },
    { immediate: true }
  )
  // Another project or page: decide again.
  // The project is also set once on load, after the list came: what is on
  // screen now counts as seen.
  const decide = () => {
    afterClear = false
    show.value = isHome.value && isEmpty.value
    listSeen = !show.value && listState.value === 'ready' && events.value.length > 0
  }
  // On a project switch the old project's list is still there: what holds for
  // the new one shows when its own list has loaded.
  let switched = false
  watch([activeProjectKey, isHome], ([project], [before]) => {
    if (project !== before) switched = true
    decide()
  })
  watch(listState, (state) => {
    if (state !== 'ready' || !switched) return
    switched = false
    decide()
  })

  const openList = () => {
    show.value = false
    listSeen = events.value.length > 0
  }

  return { show, openList }
}
