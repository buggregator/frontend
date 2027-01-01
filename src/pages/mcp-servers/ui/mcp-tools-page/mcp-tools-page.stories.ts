import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mcpNoLists, mcpProgramLists, oddTool, refundTool } from '@/entities/mcp/mocks/lists'
import { withMcpServer } from '../stories'
import McpToolsPage from './mcp-tools-page.vue'

export default {
  title: 'Screens/McpServers/McpToolsPage',
  component: McpToolsPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof McpToolsPage>
type Story = StoryObj<typeof McpToolsPage>

const server = 'srv-shop'
export const Default: Story = { decorators: [withMcpServer({ query: { server } })] }
export const AsksFirst: Story = { decorators: [withMcpServer({ query: { server, name: refundTool.name } })] }
export const OnlyJson: Story = { decorators: [withMcpServer({ query: { server, name: oddTool.name } })] }
export const Prompts: Story = { decorators: [withMcpServer({ query: { server, kind: 'prompts' } })] }
export const NobodyAsked: Story = { decorators: [withMcpServer({ query: { server }, lists: mcpNoLists })] }
export const Program: Story = { decorators: [withMcpServer({ query: { server: 'srv-files' }, lists: mcpProgramLists })] }
export const Failed: Story = { decorators: [withMcpServer({ failed: true })] }
