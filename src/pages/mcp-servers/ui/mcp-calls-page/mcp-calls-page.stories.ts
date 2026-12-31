import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { onUnmounted } from 'vue'
import { mcpDetailMock, mcpRunsMock, mcpServiceMock, mcpStatusMock } from '@/entities/mcp/mocks'
import type { McpRun, McpStatus } from '@/entities/mcp/types'
import McpCallsPage from './mcp-calls-page.vue'

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

// The answers of /api/mcp; `failed`: the server fails.
const withServer = ({ runs = mcpRunsMock, status = mcpStatusMock, failed = false }: { runs?: McpRun[]; status?: McpStatus; failed?: boolean }) => () => ({
  setup() {
    const originalFetch = window.fetch
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input).split('/api/mcp/')[1]
      if (!path) return originalFetch(input, init)
      if (failed) return json({ error: 'database is locked' }, 500)
      if (path.startsWith('status')) return json(status)
      if (path.startsWith('runs')) return json({ data: runs, meta: {} })
      if (path.startsWith('calls?')) return json({ data: mcpServiceMock, meta: {} })
      return json(mcpDetailMock(path.split('/')[1]))
    }) as typeof window.fetch
    onUnmounted(() => {
      window.fetch = originalFetch
    })
  },
  template: '<story />'
})

export default {
  title: 'Screens/McpServers/McpCallsPage',
  component: McpCallsPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof McpCallsPage>

export const Default: StoryObj<typeof McpCallsPage> = { decorators: [withServer({})] }
export const Empty: StoryObj<typeof McpCallsPage> = {
  decorators: [withServer({ runs: [], status: { ...mcpStatusMock, last_call_at: null } })]
}
export const Failed: StoryObj<typeof McpCallsPage> = { decorators: [withServer({ failed: true })] }
