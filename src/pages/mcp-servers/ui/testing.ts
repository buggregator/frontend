import { flushPromises, mount } from '@vue/test-utils'
import { vi } from 'vitest'
import type { Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { RouteName } from '@/shared/types'

// For the specs of the MCP pages: the live channel, the server and a page on its address.

type Handler = (ctx: unknown) => void
export const handlers = new Map<Handler, string>()
export const centrifugeMock = {
  useCentrifuge: () => ({
    centrifuge: {
      on: (name: string, h: Handler) => handlers.set(h, name),
      removeListener: (_: string, h: Handler) => handlers.delete(h)
    }
  })
}
export const publish = (event: string, data: unknown) =>
  handlers.forEach((name, h) => name === 'publication' && h({ data: { event, data } }))

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

export const asked: string[] = []
/** What /api/mcp/… answers: by «GET path?query», null is a 404. */
export const serve = (answer: (path: string, url: URL, init?: RequestInit) => unknown) => {
  asked.length = 0
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input, 'http://localhost')
    const path = url.pathname.replace('/api/mcp/', '')
    asked.push(`${init?.method ?? 'GET'} ${path}${url.search}`)
    const body = await answer(path, url, init)
    if (body instanceof Response) return body
    return body === null ? json({ error: 'not found' }, 404) : json(body)
  }))
}
export const setWide = (isWide: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width: 1024px') && isWide, addEventListener: vi.fn(), removeEventListener: vi.fn()
  }))

const Other = { template: '<i/>' }
export const openPage = async (page: Component, path: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mcp-servers', name: RouteName.McpCalls, component: Other },
      { path: '/mcp-servers/timeline', name: RouteName.McpTimeline, component: Other },
      { path: '/mcp-servers/servers', name: RouteName.McpServers, component: Other },
      { path: '/mcp-servers/tools', name: RouteName.McpTools, component: Other },
      { path: '/mcp-servers/connect', name: RouteName.McpConnect, component: Other },
      { path: '/sentry/exceptions/:id', name: RouteName.SentryExceptionDetail, component: Other },
      { path: '/sentry/traces/:traceId', name: RouteName.SentryTraceDetail, component: Other },
      { path: '/logs', name: RouteName.Logs, component: Other },
      { path: '/:type/:id', name: RouteName.EventPage, component: Other }
    ]
  })
  await router.push(path)
  const wrapper = mount(page, { attachTo: document.body, global: { plugins: [router] } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return { page: wrapper, router }
}
