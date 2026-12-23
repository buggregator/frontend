import type { Meta, StoryObj } from '@storybook/vue3-vite'
import SearchField from './search-field.vue'

export default {
  title: 'Shared/Fields/SearchField',
  component: SearchField,
  parameters: {
    layout: 'centered',
  },
} as Meta<typeof SearchField>

export const Default: StoryObj<typeof SearchField> = {}

export const WithQuery: StoryObj<typeof SearchField> = {
  args: {
    modelValue: 'error log',
  },
}
