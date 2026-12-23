import type { Meta, StoryObj } from '@storybook/vue3-vite'
import GenaiLabel from './genai-label.vue'

export default {
  title: 'Entities/GenAI/GenaiLabel',
  component: GenaiLabel,
  render: (args) => ({
    components: { GenaiLabel },
    setup: () => ({ args }),
    template: '<GenaiLabel v-bind="args">label</GenaiLabel>'
  })
} as Meta<typeof GenaiLabel>

export const Default: StoryObj<typeof GenaiLabel> = { args: { tone: 'plain' } }

export const Failed: StoryObj<typeof GenaiLabel> = { args: { tone: 'error' } }

export const Warning: StoryObj<typeof GenaiLabel> = { args: { tone: 'warn' } }

export const Tool: StoryObj<typeof GenaiLabel> = { args: { tone: 'tool' } }

export const New: StoryObj<typeof GenaiLabel> = { args: { tone: 'new' } }
