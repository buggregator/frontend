import type { Meta, StoryObj } from '@storybook/vue3-vite'
import ShellDesk from './shell-desk.vue'

export default {
  title: 'Widgets/ShellDesk',
  component: ShellDesk,
  globals: { look: 'b' },
  parameters: { layout: 'fullscreen' }
} as Meta<typeof ShellDesk>

// The frame of one page; what stands around it needs the app's own routes.
export const Page: StoryObj<typeof ShellDesk> = {
  args: { title: 'Settings' },
  render: (args) => ({
    components: { ShellDesk },
    setup: () => ({ args }),
    template: '<div class="desk"><ShellDesk v-bind="args"><p style="padding: 16px">The page</p></ShellDesk></div>'
  })
}
