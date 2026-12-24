import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProfileCompare from './profile-compare.vue'

const compareProfiles = vi.fn()
const getItem = vi.fn()

vi.mock('../../lib', async (original) => {
  const lib = await original<typeof import('../../lib')>()
  return { ...lib, useProfiler: () => ({ ...lib.useProfiler(), compareProfiles }) }
})
vi.mock('@/shared/lib/use-events', () => ({ useEvents: () => ({ events: { getItem } }) }))

const fn = (name: string, wt: [number, number], ct: [number, number]) => ({
  function: name, base_excl_wt: wt[0], compare_excl_wt: wt[1], base_excl_mu: 0, compare_excl_mu: 0, base_ct: ct[0], compare_ct: ct[1]
})
const reply = {
  base_totals: { wt: 242_600, mu: 168_752, ct: 1 },
  compare_totals: { wt: 99_800, mu: 168_752, ct: 1 },
  functions: [fn('row', [12_000, 12_100], [800, 800]), fn('NumberFormatter::__construct', [136_500, 30], [4015, 1])]
}
const open = async () => {
  const w = mount(ProfileCompare, { props: { baseId: 'aaaaaaaa-1', compareId: 'bbbbbbbb-2' }, global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return w
}
const rows = (w: Awaited<ReturnType<typeof open>>) => w.findAll('[data-test="compare-row"]').map((r) => r.findAll('td').map((c) => c.text().replace(/\s+/g, ' ')).filter(Boolean).join(' '))

describe('ProfileCompare', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    compareProfiles.mockReset().mockResolvedValue(reply)
    getItem.mockReset().mockResolvedValue(null)
  })

  it('says what became of the whole and which functions made it', async () => {
    const w = await open()
    expect(w.get('h2').text()).toBe('What became faster')
    expect(w.get('[data-test="compare-after"]').text()).toContain('142.8 ms less, −59%')
    expect(rows(w)).toEqual(['NumberFormatter::__construct 136.5 ms 0.03 ms −136.5 ms 4,015 to 1'])
    await w.get('[data-test="compare-scope-all"]').trigger('click')
    expect(rows(w)).toHaveLength(2)
  })

  it('compares calls and memory too', async () => {
    const w = await open()
    await w.get('[data-test="compare-metric-ct"]').trigger('click')
    expect(rows(w)).toEqual(['NumberFormatter::__construct 4,015 1 −4,014'])
    await w.get('[data-test="compare-metric-mu"]').trigger('click')
    expect(w.text()).toContain('No function changed enough')
  })

  const profile = (payload: object) => async (id: string) => ({ uuid: id, type: 'profiler', timestamp: 1, payload: { app_name: 'a', hostname: '', tags: {}, peaks: {}, ...payload } })
  const metricsOf = (w: Awaited<ReturnType<typeof open>>) => w.findAll('[data-test^="compare-metric-"]').map((b) => b.text())

  it('compares what the profiles measured: memory only', async () => {
    const leak = { function: 'leak', base_excl_wt: 0, compare_excl_wt: 0, base_excl_mu: 1_900_000, compare_excl_mu: 4_800_000, base_ct: 1, compare_ct: 1 }
    compareProfiles.mockResolvedValue({ base_totals: { wt: 0, mu: 1_900_000, ct: 1 }, compare_totals: { wt: 0, mu: 4_800_000, ct: 1 }, functions: [leak] })
    // The totals tell it before the events come, or without them.
    const w = await open()
    expect(metricsOf(w)).toEqual(['Memory', 'Calls'])
    expect(rows(w)[0]).toContain('leak 1.8 MB 4.6 MB')

    getItem.mockImplementation(profile({ metrics: ['mu'] }))
    expect(metricsOf(await open())).toEqual(['Memory', 'Calls'])
  })

  it('compares what the profiles measured: counts only, named by what they count', async () => {
    getItem.mockImplementation(profile({ metrics: [], count_type: 'goroutines' }))
    compareProfiles.mockResolvedValue({ base_totals: { ct: 600 }, compare_totals: { ct: 700 }, functions: [fn('db.Wait', [0, 0], [100, 200])] })
    const w = await open()
    expect(metricsOf(w)).toEqual([])
    expect(w.text()).toContain('Goroutines before')
    expect(rows(w)).toEqual(['db.Wait 100 200 +100'])
  })

  it('says when the server did not send every function', async () => {
    compareProfiles.mockResolvedValue({ ...reply, total: 1400 })
    const w = await open()
    expect(w.text()).toContain('2 of 1,400 functions are here.')
    // A profile without time is cut by memory or calls.
    expect(w.text()).not.toContain('time changed most')
    expect(w.text()).not.toContain('that did not change')
  })

  it('names the profiles when they are found, else shows their ids', async () => {
    const w = await open()
    expect(w.get('[data-test="compare-before"]').text()).toContain('aaaaaaaa')
    getItem.mockImplementation(async (id: string) => ({
      uuid: id, type: 'profiler', timestamp: 1_798_136_584,
      payload: { app_name: 'northwind', hostname: '', tags: { url: '/reports', version: 'as it was' }, peaks: {} }
    }))
    const named = await open()
    expect(named.get('[data-test="compare-before"]').text()).toMatch(/\/reports\s*as it was/)
  })

  it('says that it could not compare, and tries again', async () => {
    compareProfiles.mockRejectedValueOnce(new Error('offline'))
    const w = await open()
    await w.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(rows(w)).toHaveLength(1)
  })

  it('asks its page for the swap and for another profile', async () => {
    const w = await open()
    await w.get('[data-test="compare-swap"]').trigger('click')
    await w.get('[data-test="compare-other"]').trigger('click')
    expect([w.emitted('swap')?.length, w.emitted('other')?.length]).toEqual([1, 1])
  })
})
