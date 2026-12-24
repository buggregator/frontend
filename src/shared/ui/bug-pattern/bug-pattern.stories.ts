import type { Meta, StoryObj } from '@storybook/vue3-vite'
import BugPattern from './bug-pattern.vue'

export default {
  title: 'Shared/BugPattern',
  component: BugPattern
} as Meta<typeof BugPattern>

export const Default: StoryObj<typeof BugPattern> = {
  render: () => ({
    components: { BugPattern },
    template: '<div style="position: relative; height: 420px"><BugPattern /></div>'
  })
}
