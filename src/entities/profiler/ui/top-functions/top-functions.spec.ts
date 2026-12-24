import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import TopFunctions from './top-functions.vue'

const getTopFunctions = vi.fn()

vi.mock('../../lib', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useProfiler: () => ({ getTopFunctions }),
}))

// What an older server returns: biggest first, whatever `order` says.
const functions = [
  { function: 'big', ct: 50, excl_wt: 1 },
  { function: 'mid', ct: 5, excl_wt: 2 },
  { function: 'small', ct: 1, excl_wt: 3 },
]

const mountTable = async () => {
  const wrapper = mount(TopFunctions, { props: { id: 'p1' } })
  await flushPromises()
  return wrapper
}
const header = (wrapper: Pick<VueWrapper, 'findAll'>, label: string) =>
  wrapper.findAll('th').find((th) => th.text().startsWith(label))!
const firstColumn = (wrapper: Awaited<ReturnType<typeof mountTable>>) =>
  wrapper.findAll('.top-fn__row').map((row) => row.find('.top-fn__td').text())

describe('TopFunctions: sorting (frontend#280)', () => {
  beforeEach(() => {
    getTopFunctions.mockReset()
    getTopFunctions.mockResolvedValue({ functions, overall_totals: { cpu: 0, wt: 0, mu: 0, pmu: 0, ct: 0 } })
  })

  it('sorts the active column both ways on repeated clicks', async () => {
    const wrapper = await mountTable()

    await header(wrapper, 'Calls').find('button').trigger('click')
    await flushPromises()
    expect(getTopFunctions).toHaveBeenLastCalledWith('p1', expect.objectContaining({ metric: 'ct', order: 'desc' }))
    expect(firstColumn(wrapper)).toEqual(['big', 'mid', 'small'])
    expect(header(wrapper, 'Calls').attributes('aria-sort')).toBe('descending')

    await header(wrapper, 'Calls').find('button').trigger('click')
    await flushPromises()
    expect(getTopFunctions).toHaveBeenLastCalledWith('p1', expect.objectContaining({ metric: 'ct', order: 'asc' }))
    expect(firstColumn(wrapper)).toEqual(['small', 'mid', 'big'])
    expect(header(wrapper, 'Calls').attributes('aria-sort')).toBe('ascending')
  })

  it('sortable headers are buttons, the function column is not', async () => {
    const wrapper = await mountTable()

    expect(header(wrapper, 'Calls').find('button').exists()).toBe(true)
    expect(header(wrapper, 'Function').find('button').exists()).toBe(false)
    expect(header(wrapper, 'Calls').attributes('aria-sort')).toBe('none')
    expect(header(wrapper, 'Own').attributes('aria-sort')).toBe('descending')
  })
})

describe('TopFunctions: replies', () => {
  it('ignores an older reply that lands after a newer one', async () => {
    let resolveOld: (v: unknown) => void = () => {}
    const base = { overall_totals: { cpu: 0, wt: 0, mu: 0, pmu: 0, ct: 0 } }
    getTopFunctions.mockReset()
    getTopFunctions
      .mockResolvedValueOnce({ ...base, functions })
      .mockImplementationOnce(() => new Promise((r) => { resolveOld = r }))
      .mockResolvedValueOnce({ ...base, functions: [{ function: 'newest', ct: 9, excl_wt: 9 }] })
    const wrapper = await mountTable()

    await header(wrapper, 'Calls').find('button').trigger('click')
    await header(wrapper, 'Calls').find('button').trigger('click')
    await flushPromises()
    resolveOld({ ...base, functions })
    await flushPromises()

    expect(firstColumn(wrapper)).toEqual(['newest'])
  })
})

describe('TopFunctions: a profile sampled by Sentry (#527)', () => {
  it('has one metric, so no switch, and names calls samples', async () => {
    getTopFunctions.mockReset()
    getTopFunctions.mockResolvedValue({ functions, overall_totals: { cpu: 0, wt: 0, mu: 0, pmu: 0, ct: 0 } })
    const { profileTraits, provideProfileTraits } = await import('../../lib')
    const { computed, defineComponent, h } = await import('vue')
    const Host = defineComponent({
      setup() {
        provideProfileTraits(computed(() => profileTraits({ source: 'sentry', sampled: true, peaks: { wt: 5 } })))
        return () => h(TopFunctions, { id: 'p1' })
      },
    })
    const wrapper = mount(Host)
    await flushPromises()
    expect(wrapper.findAll('th').map((th) => th.text())).toEqual(['Function', 'Samples', 'With children', 'Own'])
    expect(wrapper.find('[data-test^="top-fn-metric-"]').exists()).toBe(false)
  })
})

describe('TopFunctions: another metric', () => {
  it('sorts by the same column of it', async () => {
    getTopFunctions.mockReset()
    getTopFunctions.mockResolvedValue({ functions: [{ function: 'big', ct: 1, mu: 4096, excl_mu: 2048, p_excl_mu: 50 }] })
    const wrapper = await mountTable()
    await wrapper.get('[data-test="top-fn-metric-mu"]').trigger('click')
    await flushPromises()
    expect(getTopFunctions).toHaveBeenLastCalledWith('p1', { metric: 'excl_mu', order: 'desc' })
    expect(wrapper.get('.top-fn__row').text()).toContain('2 KB')
    expect(wrapper.get('.top-fn__row').text()).toContain('50%')
  })
})

// frontend#429: the table opens sorted by what the profile measured, not by a
// wall time that is zero everywhere.
describe('TopFunctions: the first sort follows what the profile measured', () => {
  const mountWith = async (payload: Record<string, unknown>) => {
    getTopFunctions.mockReset()
    getTopFunctions.mockResolvedValue({ functions, overall_totals: { cpu: 0, wt: 0, mu: 0, pmu: 0, ct: 0 } })
    const { profileTraits, provideProfileTraits } = await import('../../lib')
    const { computed, defineComponent, h } = await import('vue')
    const Host = defineComponent({
      setup() {
        provideProfileTraits(computed(() => profileTraits(payload)))
        return () => h(TopFunctions, { id: 'p1' })
      },
    })
    const wrapper = mount(Host)
    await flushPromises()
    return wrapper
  }

  it('a counts-only profile sorts by the count column', async () => {
    const wrapper = await mountWith({ metrics: [], peaks: { ct: 10, wt: 0, cpu: 0, mu: 0, pmu: 0 } })
    expect(getTopFunctions).toHaveBeenCalledWith('p1', expect.objectContaining({ metric: 'ct', order: 'desc' }))
    expect(header(wrapper, 'Calls').attributes('aria-sort')).toBe('descending')
  })

  it('a memory-only profile sorts by exclusive memory; XHProf keeps exclusive wall time', async () => {
    await mountWith({ metrics: ['mu'] })
    expect(getTopFunctions).toHaveBeenCalledWith('p1', expect.objectContaining({ metric: 'excl_mu' }))
    await mountWith({ peaks: { ct: 10, wt: 100, cpu: 90, mu: 2048, pmu: 4096 } })
    expect(getTopFunctions).toHaveBeenCalledWith('p1', expect.objectContaining({ metric: 'excl_wt' }))
  })
})
