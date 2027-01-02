import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { failedCall, mcpCall, mcpDetail, mcpGuessMock, mcpStatusMock } from '@/entities/mcp/mocks'
import { withMcpServer } from '../stories'
import McpCallsPage from './mcp-calls-page.vue'

export default {
  title: 'Screens/McpServers/McpCallsPage',
  component: McpCallsPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof McpCallsPage>

type Story = StoryObj<typeof McpCallsPage>

export const Default: Story = { decorators: [withMcpServer()] }
export const InsideByAGuess: Story = { decorators: [withMcpServer({ query: { call: failedCall.id }, inside: mcpGuessMock })] }
const again = mcpDetail(mcpCall({ id: 'again', source: 'repeat' }))
export const Repeat: Story = { decorators: [withMcpServer({ query: { call: failedCall.id, repeat: '1' }, sent: again })] }
export const Empty: Story = { decorators: [withMcpServer({ runs: [], status: { ...mcpStatusMock, last_call_at: null } })] }
export const Failed: Story = { decorators: [withMcpServer({ failed: true })] }
