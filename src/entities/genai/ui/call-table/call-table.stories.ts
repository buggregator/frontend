import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { genaiCallMock, genaiCallsMock } from '../../mocks'
import CallTable from './call-table.vue'

export default {
  title: 'Entities/GenAI/CallTable',
  component: CallTable
} as Meta<typeof CallTable>

export const Default: StoryObj<typeof CallTable> = {
  args: { calls: genaiCallsMock }
}

export const BesideThePanel: StoryObj<typeof CallTable> = {
  args: { calls: genaiCallsMock, layout: 'narrow', selectedId: genaiCallMock.id }
}

export const Phone: StoryObj<typeof CallTable> = {
  args: { calls: genaiCallsMock, layout: 'phone' }
}

export const NewCall: StoryObj<typeof CallTable> = {
  args: { calls: genaiCallsMock, newIds: [genaiCallsMock[0].id] }
}

export const OneRun: StoryObj<typeof CallTable> = {
  args: {
    calls: genaiCallsMock,
    runIds: genaiCallsMock.filter((c) => c.trace_id === genaiCallMock.trace_id).map((c) => c.id)
  }
}
