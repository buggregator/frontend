import type { Meta, StoryObj } from '@storybook/vue3-vite'
import HeaderRows from './header-rows.vue'

export default {
  title: 'Shared/HeaderRows',
  component: HeaderRows,
  args: { modelValue: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Retry-After', value: '30' }] }
} as Meta<typeof HeaderRows>

type Story = StoryObj<typeof HeaderRows>

export const Default: Story = {}
export const Empty: Story = { args: { modelValue: [] } }
export const ReadOnly: Story = { args: { readOnly: true } }
export const WithError: Story = {
  args: { modelValue: [{ name: 'bad name', value: '1' }], error: 'Header names cannot be empty or contain spaces or “:”.' }
}
