import { computed, onUnmounted, provide, reactive, ref } from 'vue'
import {
  createMemoryHistory, createRouter, routeLocationKey, routerKey, type LocationQueryRaw, type RouteLocationNormalizedLoaded
} from 'vue-router'
import {
  mcpDetailMock, mcpInsideMock, mcpNothingInside, mcpRunsMock, mcpServerMock, mcpServersMock, mcpServiceMock, mcpStatusMock, mcpTimelineMock
} from '@/entities/mcp/mocks'
import { mcpListsMock } from '@/entities/mcp/mocks/lists'
import type { McpCallDetail, McpInside, McpListKind, McpLists, McpRun, McpServer, McpStatus } from '@/entities/mcp/types'
import { RouteName } from '@/shared/types'

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

type Answers = {
  runs?: McpRun[]
  servers?: McpServer[]
  status?: McpStatus
  // What was inside a failed call, and how the timeline is tied.
  inside?: McpInside
  // What a server offers, and the call made from the page.
  lists?: McpLists
  sent?: McpCallDetail
  // What is open: as in the address.
  query?: LocationQueryRaw
  // The server fails.
  failed?: boolean
}

// A router of the story alone: the one of the app lets no address of Storybook through.
const provideAddress = (query: LocationQueryRaw) => {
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

/** For the stories of the MCP pages: the answers of /api/mcp. */
export const withMcpServer = (answers: Answers = {}) => () => ({
  setup() {
    const { runs = mcpRunsMock, servers = mcpServersMock, status = mcpStatusMock, inside = mcpInsideMock, lists = mcpListsMock, sent } = answers
    const isReady = ref(false)
    provideAddress(answers.query ?? {}).then(() => (isReady.value = true))
    const originalFetch = window.fetch
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input).split('/api/mcp/')[1]?.replace(/\?.*/, '')
      if (!path) return originalFetch(input, init)
      if (answers.failed) return json({ error: 'database is locked' }, 500)
      const [what, id, part] = path.split('/')
      if (what === 'status') return json(status)
      if (what === 'call') return json({ call: sent?.call }, 202)
      if (what === 'calls' && sent && id === sent.call.id) return json(sent)
      if (what === 'servers' && part) return json(lists[part as McpListKind])
      if (what === 'servers') return json(id ? mcpServerMock(id) : { data: servers })
      if (what === 'runs') return json(id ? mcpTimelineMock(id, inside.tie ?? 'trace') : { data: runs, meta: {} })
      if (!id) return json({ data: mcpServiceMock, meta: {} })
      if (part === 'inside') return json(/error/.test(mcpDetailMock(id)?.call.state ?? '') ? inside : mcpNothingInside)
      return json(mcpDetailMock(id))
    }) as typeof window.fetch
    onUnmounted(() => {
      window.fetch = originalFetch
    })
    return { isReady }
  },
  template: '<story v-if="isReady" />'
})
