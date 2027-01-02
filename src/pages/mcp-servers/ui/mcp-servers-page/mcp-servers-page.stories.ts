import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { withMcpServer } from '../stories'
import McpServersPage from './mcp-servers-page.vue'

export default {
  title: 'Screens/McpServers/McpServersPage',
  component: McpServersPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof McpServersPage>

type Story = StoryObj<typeof McpServersPage>

export const Default: Story = { decorators: [withMcpServer()] }
export const Answers: Story = { decorators: [withMcpServer({ query: { server: 'srv-shop' } })] }
export const NeverCalled: Story = { decorators: [withMcpServer({ query: { server: 'srv-crm' } })] }
export const Empty: Story = { decorators: [withMcpServer({ servers: [] })] }
export const Failed: Story = { decorators: [withMcpServer({ failed: true })] }
