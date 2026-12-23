import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { genaiCallMock, genaiCallsMock } from '../../mocks'
import CallConversation from './call-conversation.vue'

export default {
  title: 'Entities/GenAI/CallConversation',
  component: CallConversation
} as Meta<typeof CallConversation>

export const Default: StoryObj<typeof CallConversation> = {
  args: { call: genaiCallMock }
}

export const Failed: StoryObj<typeof CallConversation> = {
  args: { call: genaiCallsMock.find((c) => c.status_code === 529)! }
}

export const NotRecorded: StoryObj<typeof CallConversation> = {
  args: { call: genaiCallsMock.find((c) => !c.messages.length && !c.output.length)! }
}

export const NotAllStored: StoryObj<typeof CallConversation> = {
  args: { call: genaiCallsMock.find((c) => c.omitted_messages > 0)! }
}

export const Truncated: StoryObj<typeof CallConversation> = {
  args: { call: genaiCallsMock.find((c) => c.truncated)! }
}
