import type { Meta, StoryObj } from '@storybook/vue3-vite'
import RuleRow from './rule-row.vue'

export default {
  title: 'Shared/RuleRow',
  component: RuleRow,
  args: {
    order: 1, label: 'Rate limit', name: 'Rate limit', enabled: true, lead: 'POST', condition: 'pay.test/v1/charges',
    source: 'api', tags: ['30 %'], answer: '429', tone: 'temp', hits: 3, canMoveUp: true, canMoveDown: true
  }
} as Meta<typeof RuleRow>

type Story = StoryObj<typeof RuleRow>

export const Default: Story = {}
export const Selected: Story = { args: { selected: true } }
export const Off: Story = { args: { enabled: false } }
export const ReadOnly: Story = { args: { readOnly: true, source: 'yaml' } }
export const Dropped: Story = { args: { answer: 'drop', tone: 'drop', condition: 'any request', any: true, name: '' } }
