import type { Meta, StoryObj } from '@storybook/vue3-vite'
import FactLine from './fact-line.vue'

export default {
  title: 'Shared/FactLine',
  component: FactLine
} as Meta<typeof FactLine>

export const Default: StoryObj<typeof FactLine> = {
  args: {
    facts: [
      { label: 'Wall time', value: '242.6 ms' },
      { label: 'Memory', value: '164.8 KB' },
      { label: 'answered', value: '200', tone: 'ok' }
    ]
  }
}
