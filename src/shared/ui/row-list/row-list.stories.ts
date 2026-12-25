import type { Meta, StoryObj } from '@storybook/vue3-vite'
import RowList from './row-list.vue'
import type { ListRow } from './types'

const row = (id: string, type: string, title: string, line: string, more: Partial<ListRow> = {}): ListRow => ({
  id, type, to: '/', summary: { kind: type, title, line }, ...more
})

export default {
  title: 'Shared/RowList',
  component: RowList,
  decorators: [() => ({ template: '<div style="width: 400px"><story /></div>' })]
} as Meta<typeof RowList>

export const Default: StoryObj<typeof RowList> = {
  args: {
    label: 'Things of every kind',
    rows: [
      row('1', 'trace', 'POST /checkout', 'shop, payments, 12 spans', { time: '5.4 s', bar: { share: 100, tone: 'err' } }),
      row('2', 'trace', 'GET /cart', 'shop, 4 spans', { time: '64 ms', bar: { share: 2 } }),
      row('3', 'cron', 'nightly-orders-report', 'Daily at 03:00, reported a failure', { tag: { text: 'Failed', tone: 'err' } }),
      row('4', 'queue', 'SendReceipt', 'mail, 3 tries, 212 ms, 4 min ago', { tag: { text: 'Done', tone: 'ok' } }),
      row('5', 'chat', 'Where is my order A-1057? It should have been here on Monday', 'claude-sonnet-4-5, 4 calls', { time: '01:20:40' }),
      row('6', 'feedback', 'The pay button did nothing', 'Jane Doe, on /cart', { time: '18:24:46' }),
      row('7', 'sentry', 'QueryException', 'SQLSTATE[23000]: Integrity constraint violation', { hot: true, count: 3, time: '15:10:41' })
    ]
  }
}
