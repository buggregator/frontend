import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { genaiCallMock, genaiCallsMock } from '../../mocks'
import GenaiCost from './genai-cost.vue'

export default {
  title: 'Entities/GenAI/GenaiCost',
  component: GenaiCost
} as Meta<typeof GenaiCost>

export const Default: StoryObj<typeof GenaiCost> = {
  args: { call: genaiCallMock }
}

export const Unknown: StoryObj<typeof GenaiCost> = {
  args: { call: genaiCallsMock.find((c) => c.provider === 'ollama')! }
}
