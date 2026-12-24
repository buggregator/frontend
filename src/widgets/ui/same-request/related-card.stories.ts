import type { Meta, StoryObj } from '@storybook/vue3-vite'
import RelatedCard from './related-card.vue'

export default {
  title: 'Widgets/RelatedCard',
  component: RelatedCard,
  decorators: [() => ({ template: '<div style="width: 312px"><story /></div>' })]
} as Meta<typeof RelatedCard>

type Story = StoryObj<typeof RelatedCard>

export const Default: Story = {
  args: {
    title: 'Same request',
    rows: [
      { key: '1', type: 'sentry', name: 'Error', title: 'App\\Payment\\PaymentTimeout: no answer after 5000 ms', to: '/sentry/1' },
      { key: '2', type: 'sentry-trace', name: 'Trace', title: 'http.server POST /api/checkout', note: '1 failed', failed: true, to: '/sentry/traces/1' },
      { key: '3', type: 'monolog', name: 'Logs', title: '6 logs', note: '1 error', failed: true, to: '/logs' },
      { key: '4', type: 'smtp', name: 'Mail', title: 'Your payment did not go through', to: '/smtp/1' }
    ]
  }
}

export const Guess: Story = {
  args: {
    title: 'Around the same time',
    hint: 'A guess: only the time is close, nothing ties these to the request.',
    rows: Array.from({ length: 9 }, (_, i) => ({
      key: `${i}`, type: i % 2 ? 'ray' : 'var-dump', name: 'Dump', title: `Order ${i}`, note: `${i * 120} ms after`, to: `/ray/${i}`
    }))
  }
}

export const Failed: Story = {
  args: { title: 'Same request', error: 'The server cannot be reached' }
}
