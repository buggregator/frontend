import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { genaiCallMock, genaiCallsMock } from '../../mocks'
import TokenBreakdown from './token-breakdown.vue'

export default {
  title: 'Entities/GenAI/TokenBreakdown',
  component: TokenBreakdown
} as Meta<typeof TokenBreakdown>

export const Default: StoryObj<typeof TokenBreakdown> = {
  args: { call: genaiCallMock }
}

export const Reasoning: StoryObj<typeof TokenBreakdown> = {
  args: { call: genaiCallsMock.find((c) => c.reasoning_tokens)! }
}

export const NotReported: StoryObj<typeof TokenBreakdown> = {
  args: { call: genaiCallsMock.find((c) => c.error)! }
}
