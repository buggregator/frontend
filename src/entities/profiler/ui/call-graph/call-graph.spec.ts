import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import callGraphMock from '../../mocks/profiler-callgraph.json'
import CallGraph from './call-graph.vue'

const getCallGraph = vi.fn()
setActivePinia(createPinia())

vi.mock('../../lib', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useProfiler: () => ({ getCallGraph }),
}))
vi.mock('../render-graph', () => ({
  RenderGraph: defineComponent({
    props: { height: { type: Number, required: true }, graph: { type: Object, required: true }, path: { type: Array, required: true }, selected: { type: String, required: true }, metric: { type: String, required: true } },
    emits: ['select'],
    setup: (props, { expose }) => {
      expose({ center: () => {} })
      return () => h('div', { class: 'render-graph-stub', 'data-height': props.height, 'data-path': props.path.length, 'data-metric': props.metric })
    },
  }),
}))

// jsdom has no layout and no ResizeObserver: a fake one lets the test say
// what size the browser reports for the container.
const observers: Array<(entries: unknown[]) => void> = []
class FakeResizeObserver {
  constructor(private cb: (entries: unknown[]) => void) {
    observers.push(cb)
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}
const resizeTo = (height: number) =>
  observers.forEach((cb) => cb([{ contentRect: { width: 1336, height } }]))

describe('CallGraph: graph height follows the container (frontend#391)', () => {
  beforeEach(() => {
    observers.length = 0
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    getCallGraph.mockReset()
    getCallGraph.mockResolvedValue(callGraphMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('waits for a real size, then passes it on and follows later resizes', async () => {
    const w = mount(CallGraph, { props: { id: 'p1' } })
    await flushPromises()

    // Laid out with no height yet (the tab panel before layout): no zero-height graph.
    expect(w.find('.render-graph-stub').exists()).toBe(false)

    resizeTo(500)
    await flushPromises()
    expect(w.get('.render-graph-stub').attributes('data-height')).toBe('500')

    // Fullscreen or a window resize changes the container: the graph follows.
    resizeTo(900.6)
    await flushPromises()
    expect(w.get('.render-graph-stub').attributes('data-height')).toBe('900')
  })
})

describe('CallGraph: collapsing recursion', () => {
  const toggle = '[data-test="call-graph-recursion"]'

  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    getCallGraph.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('offers no toggle when the server does not tell how it shows recursion', async () => {
    getCallGraph.mockResolvedValue(callGraphMock)

    const w = mount(CallGraph, { props: { id: 'p1' } })
    await flushPromises()

    expect(w.find(toggle).exists()).toBe(false)
  })

  it('asks for the collapsed graph and remembers the choice', async () => {
    getCallGraph.mockImplementation(async (_id: string, params: Record<string, string>) => ({
      ...callGraphMock,
      recursion: params.recursion,
    }))

    const w = mount(CallGraph, { props: { id: 'p1' } })
    await flushPromises()
    expect(getCallGraph).toHaveBeenLastCalledWith('p1', expect.objectContaining({ recursion: 'levels' }))
    expect(w.get(toggle).attributes('aria-pressed')).toBe('false')

    await w.get(toggle).trigger('click')
    await flushPromises()

    expect(getCallGraph).toHaveBeenLastCalledWith('p1', expect.objectContaining({ recursion: 'collapsed' }))
    expect(w.get(toggle).attributes('aria-pressed')).toBe('true')

    // Another profile opens collapsed too
    getCallGraph.mockClear()
    mount(CallGraph, { props: { id: 'p2' } })
    await flushPromises()
    expect(getCallGraph).toHaveBeenLastCalledWith('p2', expect.objectContaining({ recursion: 'collapsed' }))
  })
})

describe('CallGraph: only what the profile measured (#527, #421)', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    getCallGraph.mockReset()
    getCallGraph.mockResolvedValue(callGraphMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  const mountGraph = async (payload: Record<string, unknown>) => {
    const { profileTraits, provideProfileTraits } = await import('../../lib')
    const { computed } = await import('vue')
    const Host = defineComponent({
      setup() {
        provideProfileTraits(computed(() => profileTraits(payload)))
        return () => h(CallGraph, { id: 'p1' })
      },
    })
    const w = mount(Host)
    await flushPromises()
    return w
  }

  const metricsOf = (w: Awaited<ReturnType<typeof mountGraph>>) => w.findAll('[data-test^="call-graph-metric-"]').map((b) => b.text())

  it('a Sentry profile offers wall time and its samples', async () => {
    expect(metricsOf(await mountGraph({ source: 'sentry', sampled: true, peaks: { wt: 5 } }))).toEqual(['Wall time', 'Samples'])
  })

  it('a memory-only profile opens on memory and offers no CPU or wall time', async () => {
    const w = await mountGraph({ type: 'Pprof', metrics: ['mu', 'pmu'] })
    expect(getCallGraph).toHaveBeenLastCalledWith('p1', expect.objectContaining({ metric: 'mu' }))
    expect(metricsOf(w).some((t) => /cpu|wall/i.test(t))).toBe(false)
  })

  it('a profile of counts only asks for the count, and has no switch', async () => {
    const w = await mountGraph({ metrics: [], count_type: 'alloc_objects' })
    // The server compares a part of the whole for a count, too.
    expect(getCallGraph).toHaveBeenLastCalledWith('p1', expect.objectContaining({ metric: 'ct', threshold: '1' }))
    expect(w.get('.call-graph__least').text()).toContain('%')
    expect(metricsOf(w)).toEqual([])
  })

  it('«0» hides nothing, not even what cost nothing', async () => {
    const w = await mountGraph({})
    await w.get('.call-graph__least input').setValue('0')
    await vi.waitFor(() => expect(getCallGraph).toHaveBeenLastCalledWith('p1', expect.objectContaining({ threshold: '-1' })))
  })

  it('calls are other numbers in the same graph: nothing is asked again', async () => {
    const w = await mountGraph({})
    resizeTo(500)
    await flushPromises()
    await w.get('[data-test="call-graph-metric-ct"]').trigger('click')
    await flushPromises()
    expect(getCallGraph).toHaveBeenCalledTimes(1)
    expect(w.get('.render-graph-stub').attributes('data-metric')).toBe('ct')
  })
})

describe('CallGraph: the function under it', () => {
  const data = (id: string, percents: number, wt: number) =>
    ({ data: { id, name: `App\\${id} (2x)`, cost: { wt, ct: 2 }, metrics: { cost: wt, percents } } })
  const call = (source: string, target: string) => ({ data: { source, target } })

  beforeEach(() => {
    localStorage.clear()
    observers.length = 0
    vi.stubGlobal('ResizeObserver', FakeResizeObserver)
    getCallGraph.mockReset()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('is the end of the longest path; who calls it opens the caller', async () => {
    getCallGraph.mockResolvedValue({
      toolbar: [],
      nodes: [data('main', 100, 9000), data('render', 90, 8000), data('log', 2, 100)],
      edges: [call('main', 'render'), call('main', 'log')]
    })
    const w = mount(CallGraph, { props: { id: 'p1' } })
    await flushPromises()
    resizeTo(500)
    await flushPromises()
    const card = () => w.get('[data-test="call-graph-function"]')
    expect(card().text()).toContain('App\\render')
    expect(card().text()).toContain('Wall time 8 ms')
    expect(card().text()).toContain('90% of the profile')
    expect(w.get('.render-graph-stub').attributes('data-path')).toBe('2')

    await card().get('button').trigger('click')
    expect(card().get('h3').text()).toBe('App\\main')
    await w.get('[data-test="call-graph-path"]').trigger('click')
    expect(w.get('.render-graph-stub').attributes('data-path')).toBe('0')
  })

  it('says that the graph could not be loaded, and tries again', async () => {
    getCallGraph.mockRejectedValueOnce(new Error('offline'))
    const w = mount(CallGraph, { props: { id: 'p1' } })
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toContain('Could not load the call graph')
    getCallGraph.mockResolvedValue(callGraphMock)
    await w.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(false)
  })
})
