import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { genaiStatsMock } from '../../mocks'
import ModelTable from './model-table.vue'

export default {
  title: 'Entities/GenAI/ModelTable',
  component: ModelTable
} as Meta<typeof ModelTable>

export const Default: StoryObj<typeof ModelTable> = {
  args: { models: genaiStatsMock.models }
}

export const FewModels: StoryObj<typeof ModelTable> = {
  args: { models: genaiStatsMock.models.slice(0, 2) }
}
