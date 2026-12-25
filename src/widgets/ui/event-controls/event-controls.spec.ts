import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import EventControls from './event-controls.vue'

const removeList = vi.fn((_ids: string[]) => true)

const locked = ref<string[]>([])
const lockedIds = {
  items: locked,
  add: vi.fn(async (id: string) => !!(locked.value = [...locked.value, id])),
  remove: vi.fn(async (id: string) => !!(locked.value = locked.value.filter((x) => x !== id)))
}

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { removeList }, lockedIds }),
}))

const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: { template: '<div/>' } },
      { path: '/:type', name: 'events', component: { template: '<div/>' } },
      { path: '/:type/:id', name: 'event', component: { template: '<div/>' } },
    ],
  })

const clickDelete = async () => {
  const router = makeRouter()
  await router.push('/smtp/abc-123')
  await mount(EventControls, {
    props: { eventId: 'abc-123', list: '/smtp' },
    global: { plugins: [router] },
  })
    .get('button[aria-label="Delete event"]')
    .trigger('click')
  await flushPromises()
  return router
}

describe('EventControls: Delete', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    removeList.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('deletes without a question and goes to the list the page names', async () => {
    const confirm = vi.fn()
    vi.stubGlobal('confirm', confirm)

    const router = await clickDelete()

    expect(confirm).not.toHaveBeenCalled()
    expect(removeList).toHaveBeenCalledWith(['abc-123'])
    expect(router.currentRoute.value.path).toBe('/smtp')
  })

  it('stays on a favorite, which is not deleted', async () => {
    removeList.mockReturnValueOnce(false)

    const router = await clickDelete()

    expect(router.currentRoute.value.path).toBe('/smtp/abc-123')
  })
})

// #6772: a link to this event for a teammate; with sign-in on, the login page
// brings them back here (return_to).
describe('EventControls: Copy link', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.unstubAllGlobals())

  it('copies the address of this event and says so', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const router = makeRouter()
    await router.push('/smtp/abc-123?tab=html')
    const wrapper = mount(EventControls, {
      props: { eventId: 'abc-123', list: '/smtp' },
      global: { plugins: [router] },
    })

    await wrapper.get('button[aria-label="Copy link to this event"]').trigger('click')
    await flushPromises()

    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/smtp/abc-123?tab=html`)
    expect(wrapper.get('[role="status"]').text()).toBe('Link copied')
  })
})

describe('EventControls: the star', () => {
  it('puts the open event among the favorites and takes it out', async () => {
    setActivePinia(createPinia())
    const router = makeRouter()
    await router.push('/smtp/abc-123')
    const page = mount(EventControls, { props: { eventId: 'abc-123', list: '/smtp' }, global: { plugins: [router] } })
    const star = page.get('[data-test="event-star"]')
    expect([star.attributes('aria-label'), star.attributes('aria-pressed')]).toEqual(['Add to favorites', 'false'])

    await star.trigger('click')
    await flushPromises()
    expect(locked.value).toEqual(['abc-123'])
    expect([star.attributes('aria-label'), star.attributes('aria-pressed')]).toEqual(['Remove from favorites', 'true'])

    await star.trigger('click')
    await flushPromises()
    expect(locked.value).toEqual([])
  })
})
