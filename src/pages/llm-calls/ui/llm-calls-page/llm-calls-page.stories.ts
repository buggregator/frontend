import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { onUnmounted } from 'vue'
import { genaiCallsMock, genaiStatsOf } from '@/entities/genai/mocks'
import type { GenAICallDetail } from '@/entities/genai/types'
import LlmCallsPage from './llm-calls-page.vue'

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  )

// The genai API over these calls; `null`: the server fails.
const withCalls = (calls: GenAICallDetail[] | null) => () => ({
  setup() {
    const originalFetch = window.fetch
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (!url.includes('/api/genai/')) return originalFetch(input, init)
      if (!calls) return json({ message: 'database is locked' }, 500)
      if (url.includes('/stats')) return json(genaiStatsOf(calls))
      const id = /calls\/([^?]+)/.exec(url)?.[1]
      if (id) return json(calls.find((c) => c.id === id))
      return json({ data: calls, meta: { total: calls.length } })
    }) as typeof window.fetch
    onUnmounted(() => {
      window.fetch = originalFetch
    })
  },
  template: '<story />'
})

export default {
  title: 'Screens/LlmCalls/LlmCallsPage',
  component: LlmCallsPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof LlmCallsPage>

export const Default: StoryObj<typeof LlmCallsPage> = { decorators: [withCalls(genaiCallsMock)] }

export const Empty: StoryObj<typeof LlmCallsPage> = { decorators: [withCalls([])] }

export const Failed: StoryObj<typeof LlmCallsPage> = { decorators: [withCalls(null)] }
