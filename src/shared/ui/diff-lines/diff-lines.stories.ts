import type { Meta, StoryObj } from '@storybook/vue3-vite'
import DiffLines from './diff-lines.vue'

export default {
  title: 'Shared/DiffLines',
  component: DiffLines
} as Meta<typeof DiffLines>

export const Default: StoryObj<typeof DiffLines> = {
  args: {
    label: 'Value',
    lines: [{ text: '{' }, { text: '  "temperature": 21.9,', is: 'was' }, { text: '  "temperature": 22.4,', is: 'now' }, { text: '  "humidity": 61' }, { text: '}' }]
  }
}
