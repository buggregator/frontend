import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { normalizeMcpEvent } from '../../lib'
import { mcpRunEventMock, mcpStartEventMock } from '../../mocks'
import PreviewCard from './preview-card.vue'

export default {
  title: 'Entities/McpEvent/PreviewCard',
  component: PreviewCard
} as Meta<typeof PreviewCard>

type Story = StoryObj<typeof PreviewCard>

export const CallFailed: Story = { args: { event: normalizeMcpEvent(mcpRunEventMock) } }
export const DidNotStart: Story = { args: { event: normalizeMcpEvent(mcpStartEventMock) } }
