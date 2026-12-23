import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { chatTree } from '../../lib'
import { genaiSupportChat } from '../../mocks'
import CallIndex from './call-index.vue'

const { turns } = genaiSupportChat.chat
const tree = chatTree(turns)

export default {
  title: 'Entities/GenAI/CallIndex',
  component: CallIndex
} as Meta<typeof CallIndex>

export const Default: StoryObj<typeof CallIndex> = {
  args: { turns, tree, shown: new Set(turns.map((t) => t.id)), viewId: 's3' }
}
