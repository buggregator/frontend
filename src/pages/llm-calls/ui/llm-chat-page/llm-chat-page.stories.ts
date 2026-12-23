import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { genaiCallMock, genaiForkedChat, genaiSupportChat, type genaiChatOf } from '@/entities/genai/mocks'
import LlmChatPage from './llm-chat-page.vue'

const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  )

// The genai API over one chat; `null`: it was deleted.
const withChat = (mock: ReturnType<typeof genaiChatOf> | null) => () => ({
  setup() {
    useRouter().replace({ params: { chatId: mock?.chat.id ?? 'gone' } }).catch(() => {})
    const originalFetch = window.fetch
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (!url.includes('/api/genai/')) return originalFetch(input, init)
      if (!mock) return json({ message: 'chat not found' }, 404)
      if (url.includes('/messages')) return json({ data: mock.messages })
      if (url.includes('/chats/')) return json(mock.chat)
      return json(genaiCallMock)
    }) as typeof window.fetch
    onUnmounted(() => {
      window.fetch = originalFetch
    })
  },
  template: '<story />'
})

export default {
  title: 'Screens/LlmCalls/LlmChatPage',
  component: LlmChatPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof LlmChatPage>

export const Default: StoryObj<typeof LlmChatPage> = { decorators: [withChat(genaiSupportChat)] }

export const Forked: StoryObj<typeof LlmChatPage> = { decorators: [withChat(genaiForkedChat)] }

export const Deleted: StoryObj<typeof LlmChatPage> = { decorators: [withChat(null)] }
