import { flushPromises, mount } from '@vue/test-utils'
import { vi } from 'vitest'
import type { Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { serveAt } from '@/shared/lib/testing'
import { RouteName } from '@/shared/types'

// For the specs of the MCP pages: what /api/mcp answers and a page on its address.

export { asked, centrifugeMock, handlers, json, publish, setWide } from '@/shared/lib/testing'
export const serve = (answer: Parameters<typeof serveAt>[1]) => serveAt('/api/mcp/', answer)

const Other = { template: '<i/>' }
export const openPage = async (page: Component, path: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mcp-servers', name: RouteName.McpCalls, component: Other },
      { path: '/mcp-servers/timeline', name: RouteName.McpTimeline, component: Other },
      { path: '/mcp-servers/servers', name: RouteName.McpServers, component: Other },
      { path: '/mcp-servers/tools', name: RouteName.McpTools, component: Other },
      { path: '/mcp-servers/problems', name: RouteName.McpProblems, component: Other },
      { path: '/mcp-servers/connect', name: RouteName.McpConnect, component: Other },
      { path: '/sentry/exceptions/:id', name: RouteName.SentryExceptionDetail, component: Other },
      { path: '/sentry/traces/:traceId', name: RouteName.SentryTraceDetail, component: Other },
      { path: '/llm-calls', name: RouteName.LlmCalls, component: Other },
      { path: '/llm-calls/chat/:chatId', name: RouteName.LlmChat, component: Other },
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
