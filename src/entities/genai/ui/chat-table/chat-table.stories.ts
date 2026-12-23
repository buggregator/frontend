import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { genaiForkedChat, genaiSupportChat } from '../../mocks'
import ChatTable from './chat-table.vue'

export default {
  title: 'Entities/GenAI/ChatTable',
  component: ChatTable
} as Meta<typeof ChatTable>

export const Default: StoryObj<typeof ChatTable> = {
  args: { chats: [genaiSupportChat.chat, genaiForkedChat.chat], marks: { s1: '+2 calls' } }
}
