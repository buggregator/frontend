import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { span } from './request-mocks'
import SpanList from './span-list.vue'

export default { title: 'Widgets/SpanList', component: SpanList } as Meta<typeof SpanList>

const query = (id: string, at: number) =>
  span(id, 'db', at, 4, { description: 'SELECT carts', attributes: { 'db.query.text': 'SELECT id, sku FROM carts WHERE customer_id = $1' } })

export const Default: StoryObj<typeof SpanList> = {
  args: {
    spans: [
      query('q1', 10), query('q2', 20), query('q3', 30),
      span('POST payments.example/charges', 'http.client', 60, 4800, { is_error: true, attributes: { 'http.request.method': 'POST', 'server.address': 'payments.example' } })
    ]
  }
}
