<script lang="ts" setup>
import { computed, provide, shallowReactive } from 'vue'
import {
  routeLocationKey,
  routerKey,
  RouterView,
  START_LOCATION,
  useRouter,
  type RouteLocationNormalizedLoaded,
  type RouteLocationRaw,
  type RouteLocationResolved,
  type Router
} from 'vue-router'
import { providePane, type Pane } from '@/shared/lib/shell'

// One of the two pages on screen. To what is inside, `route` is the address:
// useRoute() gives it, and a change of the query alone is a change of it.
const props = defineProps<{
  route: RouteLocationNormalizedLoaded
  pane: Pane
  // The page moves within its own address; true: nothing more to do.
  onOwnMove?: (to: RouteLocationResolved) => boolean
}>()

const scoped = {} as RouteLocationNormalizedLoaded
for (const key of Object.keys(START_LOCATION) as (keyof RouteLocationNormalizedLoaded)[]) {
  Object.defineProperty(scoped, key, { enumerable: true, get: () => props.route[key] })
}
provide(routeLocationKey, shallowReactive(scoped))

const router = useRouter()
const resolve = (to: RouteLocationRaw) => router.resolve(to, props.route)
const go = (to: RouteLocationRaw, replace: boolean) => {
  const target = resolve(to)
  if (props.onOwnMove?.(target as RouteLocationResolved)) return Promise.resolve()
  const state = typeof to === 'object' ? to.state : undefined
  return router[replace ? 'replace' : 'push']({
    path: target.path,
    query: target.query,
    hash: target.hash,
    ...(state && { state })
  })
}
provide(
  routerKey,
  Object.assign(Object.create(router) as Router, {
    resolve,
    push: (to: RouteLocationRaw) => go(to, typeof to === 'object' && !!to.replace),
    replace: (to: RouteLocationRaw) => go(to, true)
  })
)

providePane(props.pane)
const view = computed(() => props.route)
</script>

<template>
  <RouterView :route="view" />
</template>
