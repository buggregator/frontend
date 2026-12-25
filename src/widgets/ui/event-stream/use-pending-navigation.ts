import { onBeforeUnmount, ref } from 'vue'
import { useRouter, type RouteLocationNormalized } from 'vue-router'

/** Another page was asked for and still loads: going elsewhere now would cancel it. */
export const usePendingNavigation = () => {
  const router = useRouter()
  const isPending = ref(false)
  let target: RouteLocationNormalized | undefined
  // A cancelled one ends after its successor has begun.
  const end = (to: RouteLocationNormalized) => {
    if (to === target) isPending.value = false
  }
  const stops = [
    router.beforeEach((to) => {
      target = to
      isPending.value = true
    }),
    router.afterEach(end),
    router.onError((_, to) => end(to))
  ]
  onBeforeUnmount(() => stops.forEach((stop) => stop()))
  return isPending
}
