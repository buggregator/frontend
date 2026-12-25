import type { Meta, StoryObj } from '@storybook/vue3-vite'
import MomentList from './moment-list.vue'
import { markersOf, momentsOf } from './moments'
import { detail, ITEMS, span } from './request-mocks'

const trace = detail([
  span('INSERT INTO orders', 'db', 20, 5),
  span('POST payments.example/charges', 'http.client', 60, 4800, { is_error: true })
])

export default {
  title: 'Widgets/MomentList',
  component: MomentList,
  decorators: [() => ({ template: '<div style="width: 312px"><story /></div>' })]
} as Meta<typeof MomentList>

export const Default: StoryObj<typeof MomentList> = {
  args: { moments: momentsOf(ITEMS, trace, markersOf(ITEMS, trace)), currentId: 'err' }
}
