import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { readyPluginsMock } from '../../mocks'
import ReadyPlugins from './ready-plugins.vue'

export default {
  title: 'Entities/Plugin/ReadyPlugins',
  component: ReadyPlugins
} as Meta<typeof ReadyPlugins>

export const Default: StoryObj<typeof ReadyPlugins> = {
  args: { plugins: readyPluginsMock }
}

export const TurningOn: StoryObj<typeof ReadyPlugins> = {
  args: { plugins: readyPluginsMock, adding: 'reports' }
}
