import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { normalizeMcpEvent } from '../../lib'
import { mcpRunEventMock, mcpStartEventMock } from '../../mocks'
import McpPage from './mcp-page.vue'

export default {
  title: 'Entities/McpEvent/McpPage',
  component: McpPage
} as Meta<typeof McpPage>

type Story = StoryObj<typeof McpPage>

export const CallFailed: Story = { args: { event: normalizeMcpEvent(mcpRunEventMock) } }
export const DidNotStart: Story = { args: { event: normalizeMcpEvent(mcpStartEventMock) } }
