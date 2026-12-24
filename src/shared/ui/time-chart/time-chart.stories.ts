import type { Meta, StoryObj } from '@storybook/vue3-vite'
import TimeChart from './time-chart.vue'
import type { TimeChartData } from './types'

const FROM = 1_798_100_000
const STEP = 60
const STEPS = 40

// Values that go up and down the same way on every draw: the shots of the story
// are compared.
const wave = (base: number, swing: number, turn: number) =>
  Array.from({ length: STEPS }, (_, i) => Math.round(base + swing * Math.sin(i / 4 + turn) + (swing / 3) * Math.sin(i * 1.7)))

const chart = (patch: Partial<TimeChartData>): TimeChartData => ({
  kind: 'line',
  from: FROM,
  step: STEP,
  steps: STEPS,
  partial: false,
  unit: 'ms',
  fromZero: true,
  series: [],
  restarts: [],
  ...patch
})

export default {
  title: 'Shared/TimeChart',
  component: TimeChart,
  args: {
    domain: { from: FROM, to: FROM + STEP * STEPS },
    height: 220,
    large: true
  }
} as Meta<typeof TimeChart>

export const Percentiles: StoryObj<typeof TimeChart> = {
  args: {
    label: 'Response time',
    data: chart({
      series: [
        { key: 'p99', label: 'p99', color: 'var(--chart-p99)', points: wave(420, 60, 1) },
        { key: 'p95', label: 'p95', color: 'var(--chart-p95)', points: wave(260, 40, 0.5) },
        { key: 'p50', label: 'p50', color: 'var(--chart-p50)', points: wave(120, 25, 0) }
      ]
    })
  }
}

export const Bars: StoryObj<typeof TimeChart> = {
  args: {
    label: 'Requests by result',
    data: chart({
      kind: 'bar',
      unit: '',
      partial: true,
      series: [
        { key: 'ok', label: 'ok', color: 'var(--chart-1)', points: wave(60, 20, 0) },
        { key: 'error', label: 'error', color: 'var(--chart-error)', points: wave(12, 8, 2) }
      ]
    })
  }
}
