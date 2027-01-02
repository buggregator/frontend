import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nearbyRows } from '@/widgets/ui/same-request/request-rows'
import { typePageLink } from '@/shared/constants'
import { eventLink } from '@/shared/lib/event-link'
import { useSettingsStore } from '@/shared/stores'
import { EventTypes, RouteName } from '@/shared/types'
import { createAppRouter } from './create-app-router'

// What the server answers itself on GET, never with the page: a reload there
// loses the person's place. From its mux: internal/app/app.go (/mcp, /ws,
// /connection, /healthz), internal/auth, and the modules mcpdebug (/mcp/{name}),
// httpdumps (/mock), sentry (/ping), ray (/locks, /_availability_check).
// Not here: /metrics, a browser gets the page there (internal/metrics), and the
// paths that only take a POST (/csp, /html, /sms).
const SERVER = [
  '/api', '/auth', '/connection', '/ws', '/healthz', '/mcp', '/mock', '/ping', '/locks', '/_availability_check'
]
const isOfServer = (path: string) => SERVER.some((own) => path === own || path.startsWith(`${own}/`))

describe('the addresses of the server', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useSettingsStore().isFetched = true
  })

  it('no route begins with one', () => {
    const paths = createAppRouter().getRoutes().map(({ path }) => path)
    expect(paths).toContain('/mcp-servers')
    expect(paths.filter(isOfServer)).toEqual([])
  })

  it.each(SERVER.flatMap((own) => [own, `${own}/x`, `${own}/x/y`]))('%s is no page', async (path) => {
    const router = createAppRouter()
    await router.push(path)
    expect([RouteName.NotFound, undefined]).toContain(router.currentRoute.value.name)
  })

  it.each(Object.values(EventTypes))('%s: no link to an event or to its list leads there', (type) => {
    const router = createAppRouter()
    const [row] = nearbyRows([{ kind: 'event', type, id: 'x' }] as never)
    const links = [eventLink({ type, uuid: 'x' }), typePageLink(type), row!.to!]
    expect(links.map((to) => router.resolve(to).path).filter(isOfServer)).toEqual([])
  })

  it('an MCP event and the list of them open again by their address', () => {
    const router = createAppRouter()
    const reload = (to: Parameters<typeof router.resolve>[0]) => router.resolve(router.resolve(to).fullPath)
    expect(reload(eventLink({ type: EventTypes.Mcp, uuid: 'x' }))).toMatchObject({
      path: '/mcp-servers/events/x', name: RouteName.McpEvent, params: { type: 'mcp', id: 'x' }
    })
    expect(reload(typePageLink(EventTypes.Mcp))).toMatchObject({
      path: '/mcp-servers/events', name: RouteName.McpEvents, params: { type: 'mcp' }
    })
  })
})
