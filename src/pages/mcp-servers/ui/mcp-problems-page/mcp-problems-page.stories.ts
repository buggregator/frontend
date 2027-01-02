import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mcpFindingsMock, mcpStatusMock } from '@/entities/mcp/mocks'
import { withMcpServer } from '../stories'
import McpProblemsPage from './mcp-problems-page.vue'

export default {
  title: 'Screens/McpServers/McpProblemsPage',
  component: McpProblemsPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof McpProblemsPage>

type Story = StoryObj<typeof McpProblemsPage>
const nothing = { ...mcpFindingsMock, data: [] }

export const Default: Story = { decorators: [withMcpServer()] }
export const NothingWrong: Story = { decorators: [withMcpServer({ problems: nothing })] }
export const Empty: Story = { decorators: [withMcpServer({ problems: nothing, status: { ...mcpStatusMock, last_call_at: null } })] }
export const Failed: Story = { decorators: [withMcpServer({ failed: true })] }
