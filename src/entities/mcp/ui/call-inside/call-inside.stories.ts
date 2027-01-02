import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mcpGuessMock, mcpInsideMock, mcpNothingInside } from '../../mocks'
import CallInside from './call-inside.vue'

export default {
  title: 'Entities/Mcp/CallInside',
  component: CallInside,
  args: { timelineTo: { query: {} } },
  decorators: [() => ({ template: '<div style="padding: 16px; background: var(--page); color: var(--text)"><story /></div>' })]
} as Meta<typeof CallInside>

type Story = StoryObj<typeof CallInside>

export const Default: Story = { args: { inside: mcpInsideMock } }
export const ByAGuess: Story = { args: { inside: mcpGuessMock } }
export const Nothing: Story = { args: { inside: mcpNothingInside } }
export const NotRead: Story = { args: { inside: null, error: 'database is locked' } }
