import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mcpGuessMock, mcpModelTimelineMock, mcpStatusMock } from '@/entities/mcp/mocks'
import { withMcpServer } from '../stories'
import McpTimelinePage from './mcp-timeline-page.vue'

export default {
  title: 'Screens/McpServers/McpTimelinePage',
  component: McpTimelinePage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof McpTimelinePage>

type Story = StoryObj<typeof McpTimelinePage>
const query = { run: 'run-pay' }

export const Default: Story = { decorators: [withMcpServer({ query })] }
export const ByAGuess: Story = { decorators: [withMcpServer({ query, inside: mcpGuessMock })] }
export const WithTheModel: Story = { decorators: [withMcpServer({ query, timeline: mcpModelTimelineMock() })] }
export const WithTheModelByAGuess: Story = { decorators: [withMcpServer({ query, timeline: mcpModelTimelineMock('guess') })] }
export const OnlyTheCall: Story = { decorators: [withMcpServer({ query: { ...query, call: 'call-pay' } })] }
export const Empty: Story = { decorators: [withMcpServer({ runs: [], status: { ...mcpStatusMock, last_call_at: null } })] }
