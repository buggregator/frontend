import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import FeedBar from './feed-bar.vue'

// The list of a field is a chunk of its own, fetched before the click.
beforeAll(() => import('@/shared/ui/fields/field-list.vue'))

const getFacets = vi.fn()
vi.mock('@/shared/lib/io', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/io')>()),
  useEventsRequests: () => ({ getFacets })
}))
vi.mock('../page-header/use-feed-pause', async () => {
  const { ref } = await import('vue')
  return { useFeedPause: () => ({ shownCount: ref(3), hiddenCount: ref(0), isPaused: ref(false), toggle: vi.fn() }) }
})

const TYPE = { id: 'type', label: 'Type', kind: 'multi' as const, value: ['sentry'], options: [{ value: 'sentry' }] }
const host = { key: 'host', value: 'web-1', not: false }

describe('FeedBar', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    getFacets.mockReset().mockResolvedValue({ host: [{ value: 'web-1', count: 3 }, { value: 'web-2', count: 1 }] })
  })
  afterEach(() => (document.body.innerHTML = ''))

  const render = () => mount(FeedBar, { props: { type: EventTypes.Sentry, own: [TYPE] }, attachTo: document.body })
  const open = async (w: ReturnType<typeof render>, id: string) => {
    await w.get(`[data-filter="${id}"] [data-test="picker-field"]`).trigger('click')
    await flushPromises()
  }

  it('asks for the values when a list opens, and puts a pick into the store', async () => {
    const w = render()
    expect(getFacets).not.toHaveBeenCalled()
    await open(w, 'host')
    expect(getFacets).toHaveBeenCalledOnce()
    await w.get('[data-value="web-1"]').trigger('click')
    await w.get('[data-value="web-2"] .field-list__not').trigger('click')
    await flushPromises()
    expect(useEventsStore().filters).toEqual([host, { key: 'host', value: 'web-2', not: true }])
    w.unmount()
  })

  it('the values cannot be loaded: says so and tries again', async () => {
    getFacets.mockRejectedValueOnce(new Error('503'))
    const w = render()
    await open(w, 'host')
    await w.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.findAll('[role="option"]')).toHaveLength(2)
    w.unmount()
  })

  it('Reset gives the page its own filters first, then empties the store', async () => {
    const store = useEventsStore()
    store.setFilters([host])
    store.searchQuery = 'order'
    let finish = () => {}
    const w = mount(FeedBar, {
      props: {
        type: EventTypes.Sentry,
        own: [TYPE],
        onOwn: (_changed, written) => written(new Promise<void>((done) => (finish = done)))
      }
    })
    await w.get('[data-test="filter-reset"]').trigger('click')
    await flushPromises()
    expect(w.emitted('own')![0][0]).toEqual({ type: { value: [], not: [] } })
    expect(store.searchQuery).toBe('')
    // The address is being written: the store's part waits for it.
    expect(store.filters).toEqual([host])
    finish()
    await flushPromises()
    expect(store.filters).toEqual([])
  })
})
