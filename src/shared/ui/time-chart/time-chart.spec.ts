import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import TimeChart from './time-chart.vue'
import type { TimeChartData } from './types'
import { provideChartHover } from './use-chart-hover'

const data = (patch: Partial<TimeChartData> = {}): TimeChartData => ({
  kind: 'bar',
  from: 1_800_000_000,
  step: 60,
  steps: 3,
  partial: true,
  unit: '',
  fromZero: true,
  series: [{ key: 'a', label: 'count', color: 'red', points: [1, null, 3] }],
  restarts: [],
  ...patch
})
const domain = { from: 1_800_000_000, to: 1_800_000_180 }
const mountChart = (props = {}) =>
  mount(TimeChart, {
    props: { data: data(), domain, label: 'requests', ...props },
    attachTo: document.body
  })
const tooltip = () => document.querySelector('[data-test="chart-tooltip"]')

describe('TimeChart', () => {
  afterEach(() => (document.body.innerHTML = ''))

  it('draws a bar per value and marks the step still filling', () => {
    const bars = mountChart().findAll('[data-test="chart-bar"]')
    expect(bars).toHaveLength(2)
    expect(bars[1].classes()).toContain('time-chart__bar--partial')
  })

  it('draws one value of a line as a dot', () => {
    const series = [{ key: 'a', label: 'avg', color: 'red', points: [null, 5, null] }]
    const chart = mountChart({ data: data({ kind: 'line', series }) })
    expect(chart.findAll('[data-test="chart-dot"]')).toHaveLength(1)
  })

  it('names a restart on the large chart', () => {
    const chart = mountChart({ large: true, data: data({ restarts: [1_800_000_070, 5] }) })
    const marks = chart.findAll('[data-test="chart-restart"]')
    expect(marks).toHaveLength(1)
    expect(marks[0].text()).toBe('restart')
  })

  it('writes the word once for restarts close together', () => {
    const restarts = [1_800_000_070, 1_800_000_072]
    const chart = mountChart({ large: true, data: data({ restarts }) })
    const names = chart.findAll('[data-test="chart-restart"]').map((m) => m.text())
    expect(names).toEqual(['restart', ''])
  })

  it('tells screen readers the last and highest value', () => {
    expect(mountChart().attributes('aria-label')).toContain('count: last 3, highest 3')
  })

  it('moves by a step with the arrow keys and picks with Enter', async () => {
    const chart = mountChart()
    await chart.trigger('keydown', { key: 'ArrowRight' })
    expect(tooltip()?.textContent).toContain('This step is still filling.')
    await chart.trigger('keydown', { key: 'ArrowLeft' })
    expect(tooltip()?.textContent).toContain('No values in this step')
    await chart.trigger('keydown', { key: 'Home' })
    await chart.trigger('keydown', { key: 'Enter' })
    expect(chart.emitted('pick')).toEqual([[1_800_000_000]])
    await chart.trigger('keydown', { key: 'Escape' })
    expect(tooltip()).toBeNull()
  })

  it('shows the same moment on every chart of the page', async () => {
    const Page = defineComponent({
      setup() {
        provideChartHover()
        return () => [1, 2].map((n) => h(TimeChart, { data: data(), domain, label: `${n}` }))
      }
    })
    const page = mount(Page, { attachTo: document.body })
    await page.find('.time-chart').trigger('keydown', { key: 'Home' })
    expect(page.findAll('[data-test="chart-crosshair"]')).toHaveLength(2)
    expect(document.querySelectorAll('[data-test="chart-tooltip"]')).toHaveLength(1)
  })
})
