import type { Meta, StoryObj } from '@storybook/vue3-vite'
import McpConnectPage from './mcp-connect-page.vue'

export default {
  title: 'Screens/McpServers/McpConnectPage',
  component: McpConnectPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof McpConnectPage>

export const Default: StoryObj<typeof McpConnectPage> = {}
