import { computed, shallowRef, watch } from 'vue'
import {
  loadRouteLocation,
  useRouter,
  type RouteLocationNormalizedLoaded,
  type RouteLocationRaw
} from 'vue-router'
import { listOf, placeOf } from './desk-layout'

// The list belongs to an entry of the browser's history: it is there again
// after a reload and with Back.
const KEY = 'deskList'
const keptList = (): string | undefined => window.history.state?.[KEY]
const keepList = (path: string) => {
  if (keptList() !== path) window.history.replaceState({ ...window.history.state, [KEY]: path }, '')
}

// Two pages on screen from one address (#12593). A list's address shows the
// list; an event's shows the event, and the list stays the one it was opened
// from. By a link: the list of its section.
export const useDeskPlaces = () => {
  const router = useRouter()
  const route = router.currentRoute
  const list = shallowRef<RouteLocationNormalizedLoaded>()
  // Before the first page is known nothing is drawn.
  const place = computed(() => (route.value.matched.length ? placeOf(route.value) : 'bare'))

  const load = async (to: RouteLocationRaw) => {
    const resolved = router.resolve(to)
    return loadRouteLocation(resolved)
  }

  watch(
    route,
    async (to) => {
      if (place.value === 'list') {
        list.value = to
        keepList(to.fullPath)
      }
      if (place.value !== 'detail') return
      const own = listOf(to)
      const wanted = keptList() ?? list.value?.fullPath ?? (own && router.resolve(own).fullPath)
      if (!wanted) return
      keepList(wanted)
      if (list.value?.fullPath === wanted) return
      const loaded = await load(wanted)
      // Another page was opened meanwhile.
      if (route.value === to) list.value = loaded
    },
    { immediate: true }
  )

  // The list changes its own address (a filter, a search) under an open event.
  const setList = (to: RouteLocationNormalizedLoaded) => {
    list.value = to
    keepList(to.fullPath)
  }

  return { route, place, list, load, setList }
}
