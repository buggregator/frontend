import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { genaiStatsMock } from '../../mocks'
import TotalsStrip from './totals-strip.vue'

export default {
  title: 'Entities/GenAI/TotalsStrip',
  component: TotalsStrip
} as Meta<typeof TotalsStrip>

export const Default: StoryObj<typeof TotalsStrip> = {
  args: { total: genaiStatsMock.total }
}

export const Compact: StoryObj<typeof TotalsStrip> = {
  args: { total: genaiStatsMock.total, compact: true }
}

export const NoPrices: StoryObj<typeof TotalsStrip> = {
  args: { total: { ...genaiStatsMock.total, cost_usd: null, unpriced_calls: 20 } }
}
