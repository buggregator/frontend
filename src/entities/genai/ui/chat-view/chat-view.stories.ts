import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { chatBlocks, chatTree } from '../../lib'
import { genaiSupportChat } from '../../mocks'
import ChatView from './chat-view.vue'

const { turns } = genaiSupportChat.chat
const tree = chatTree(turns)

export default {
  title: 'Entities/GenAI/ChatView',
  component: ChatView
} as Meta<typeof ChatView>

export const Default: StoryObj<typeof ChatView> = {
  args: { turns, tree, blocks: chatBlocks(tree, { picked: {}, expanded: [], openCall: '' }), messages: new Map(genaiSupportChat.messages.map((m) => [m.call_id, m])), openId: 's3', newIds: ['s5'] }
}
