import type { Meta, StoryObj } from '@storybook/vue3-vite'
import CopyButton from './copy-button.vue'

export default {
  title: 'Shared/CopyButton',
  component: CopyButton
} as Meta<typeof CopyButton>

export const Default: StoryObj<typeof CopyButton> = {
  args: { text: 'curl https://api.test', label: 'Copy cURL', icon: 'terminal' }
}
export const IconOnly: StoryObj<typeof CopyButton> = {
  args: { text: '{}', label: 'Copy the body', iconOnly: true }
}
