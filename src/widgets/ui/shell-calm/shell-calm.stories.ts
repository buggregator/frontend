import type { Meta, StoryObj } from '@storybook/vue3-vite'
import ShellCalm from './shell-calm.vue'

export default {
  title: 'Widgets/ShellCalm',
  component: ShellCalm,
  globals: { look: 'a' },
  parameters: { layout: 'fullscreen' }
} as Meta<typeof ShellCalm>

export const Default: StoryObj<typeof ShellCalm> = {
  args: { title: 'All events', count: { shown: 13, total: 500 } },
  render: (args) => ({
    components: { ShellCalm },
    setup: () => ({ args }),
    template: '<ShellCalm v-bind="args"><p style="padding: 16px">The page</p></ShellCalm>'
  })
}
