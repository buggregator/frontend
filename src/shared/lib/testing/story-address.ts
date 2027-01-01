import { computed, provide, reactive } from 'vue'
import {
  createMemoryHistory, createRouter, routeLocationKey, routerKey, type LocationQueryRaw, type RouteLocationNormalizedLoaded
} from 'vue-router'
import { RouteName } from '../../types'

// A router of the story alone: the one of the app lets no address of Storybook through.
export const provideAddress = (query: LocationQueryRaw) => {
  const component = { template: '<i />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component }, ...Object.values(RouteName).map((name) => ({ path: `/${name}`, name, component }))]
  })
  const { currentRoute } = router
  const keys = Object.keys(currentRoute.value) as (keyof RouteLocationNormalizedLoaded)[]
  provide(routerKey, router)
  provide(routeLocationKey, reactive(
    Object.fromEntries(keys.map((key) => [key, computed(() => currentRoute.value[key])]))
  ) as unknown as RouteLocationNormalizedLoaded)
  return router.replace({ path: '/', query })
}
