import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FlameGraph from './flame-graph.vue'

const { charts, getFlameChart } = vi.hoisted(() => ({
  charts: [] as { data: { name: string }[] }[],
  getFlameChart: vi.fn()
}))

vi.mock('flame-chart-js', () => ({
  FlameChart: class {
    data: { name: string }[]
    interactionsEngine = { destroy: vi.fn() }
    render = vi.fn()
    on = vi.fn()
    resize = vi.fn()
    removeAllListeners = vi.fn()
    constructor({ data }: { data: { name: string }[] }) {
      this.data = data
      charts.push(this)
    }
  }
}))

vi.mock('../../lib', async (original) => ({
  ...(await original<typeof import('../../lib')>()),
  useProfiler: () => ({ getFlameChart })
}))

const mountGraph = async () => {
  const wrapper = mount(FlameGraph, { props: { id: 'p1' as never }, global: { plugins: [createPinia()] } })
  await flushPromises()
  return wrapper
}

const node = (name: string) => [{ name, children: [] }]

beforeEach(() => {
  charts.length = 0
  getFlameChart.mockReset()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})
afterEach(() => {
  document.documentElement.removeAttribute('class')
  vi.restoreAllMocks()
})

describe('flame graph of a profile', () => {
  it('draws again in another theme from the data it has', async () => {
    getFlameChart.mockResolvedValue(node('main'))
    const wrapper = await mountGraph()
    expect(charts).toHaveLength(1)

    document.documentElement.classList.add('dark')
    await flushPromises()
    expect(charts).toHaveLength(2)
    expect(charts[1].data[0].name).toBe('main')
    expect(getFlameChart).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('draws the last metric only, whatever answer comes last', async () => {
    const answers: ((data: unknown) => void)[] = []
    getFlameChart.mockImplementation(() => new Promise((resolve) => answers.push(resolve)))
    const wrapper = await mountGraph()
    wrapper.getComponent({ name: 'SegmentedControl' }).vm.$emit('update:modelValue', 'cpu')
    await flushPromises()
    expect(answers).toHaveLength(2)

    answers[1](node('second'))
    await flushPromises()
    answers[0](node('first'))
    await flushPromises()
    expect(charts.map(({ data }) => data[0].name)).toEqual(['second'])
    wrapper.unmount()
  })

  it('draws nothing when it was left during the load', async () => {
    let answer = (_: unknown) => {}
    getFlameChart.mockImplementation(() => new Promise((resolve) => (answer = resolve)))
    const wrapper = await mountGraph()
    wrapper.unmount()
    answer(node('main'))
    await flushPromises()
    expect(charts).toHaveLength(0)
  })
})
