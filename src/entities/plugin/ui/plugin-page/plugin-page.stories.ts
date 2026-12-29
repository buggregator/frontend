import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { normalizePluginEvent } from '../../lib'
import { pluginCardMock, pluginEdgeMock } from '../../mocks'
import PluginPage from './plugin-page.vue'

export default {
  title: 'Entities/Plugin/Page',
  component: PluginPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof PluginPage>

export const Default: StoryObj<typeof PluginPage> = {
  args: { event: normalizePluginEvent(pluginCardMock) }
}

export const LongEmptyAndUnknown: StoryObj<typeof PluginPage> = {
  args: { event: normalizePluginEvent(pluginEdgeMock) }
}
