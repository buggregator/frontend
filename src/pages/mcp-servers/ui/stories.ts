import { onUnmounted, ref } from 'vue'
import type { LocationQueryRaw } from 'vue-router'
import {
  mcpDetailMock, mcpFindingsMock, mcpInsideMock, mcpListsMock, mcpNothingInside, mcpRunsMock, mcpServerMock, mcpServersMock, mcpServiceMock, mcpStatusMock, mcpTimelineMock
} from '@/entities/mcp/mocks'
import type {
  McpCallDetail, McpFindings, McpInside, McpListKind, McpLists, McpRun, McpServer, McpStatus, McpTimeline
} from '@/entities/mcp/types'
import { provideAddress } from '@/shared/lib/testing/story-address'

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
  problems?: McpFindings
  // Of the open run, in place of the one of the payment.
  timeline?: McpTimeline
  // What is open: as in the address.
  query?: LocationQueryRaw
  // The server fails.
  failed?: boolean
}

/** For the stories of the MCP pages: the answers of /api/mcp. */
export const withMcpServer = (answers: Answers = {}) => () => ({
  setup() {
    const { runs = mcpRunsMock, servers = mcpServersMock, status = mcpStatusMock, inside = mcpInsideMock, lists = mcpListsMock, sent, problems = mcpFindingsMock, timeline } = answers
    const isReady = ref(false)
    provideAddress(answers.query ?? {}).then(() => (isReady.value = true))
    const originalFetch = window.fetch
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input).split('/api/mcp/')[1]?.replace(/\?.*/, '')
      if (!path) return originalFetch(input, init)
      if (answers.failed) return json({ error: 'database is locked' }, 500)
      const [what, id, part] = path.split('/')
      if (what === 'status') return json(status)
      if (what === 'problems') return json(problems)
      if (what === 'call' || what === 'repeat') return json({ call: sent?.call }, 202)
      if (what === 'calls' && sent && id === sent.call.id) return json(sent)
      if (what === 'servers' && part) return json(lists[part as McpListKind])
      if (what === 'servers') return json(id ? mcpServerMock(id) : { data: servers })
      if (what === 'runs') return json(id ? timeline ?? mcpTimelineMock(id, inside.tie ?? 'trace') : { data: runs, meta: {} })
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
