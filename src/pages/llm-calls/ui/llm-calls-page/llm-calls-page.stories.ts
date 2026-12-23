import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { onUnmounted } from 'vue'
import { genaiForkedChat, genaiStatsOf, genaiSupportChat } from '@/entities/genai/mocks'
import type { GenAIChatDetail } from '@/entities/genai/types'
import LlmCallsPage from './llm-calls-page.vue'

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  )

// The genai API over these chats; `null`: the server fails.
const withChats = (chats: GenAIChatDetail[] | null) => () => ({
  setup() {
    const originalFetch = window.fetch
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (!url.includes('/api/genai/')) return originalFetch(input, init)
      if (!chats) return json({ message: 'database is locked' }, 500)
      if (url.includes('/stats')) return json(genaiStatsOf(chats.flatMap((c) => c.turns)))
      return json({ data: chats, meta: { total: chats.length } })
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

export const Default: StoryObj<typeof LlmCallsPage> = { decorators: [withChats([genaiSupportChat.chat, genaiForkedChat.chat])] }

export const Empty: StoryObj<typeof LlmCallsPage> = { decorators: [withChats([])] }

export const Failed: StoryObj<typeof LlmCallsPage> = { decorators: [withChats(null)] }
