import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import EventControls from './event-controls.vue'

const removeById = vi.fn((_id: string) => Promise.resolve(true))

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { removeById } }),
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
    removeById.mockClear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the event when the person cancels', async () => {
    vi.stubGlobal('confirm', vi.fn(() => false))

    const router = await clickDelete()

    expect(removeById).not.toHaveBeenCalled()
    expect(router.currentRoute.value.path).toBe('/smtp/abc-123')
  })

  it('deletes after confirmation and goes to the list the page names', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true))

    const router = await clickDelete()

    expect(removeById).toHaveBeenCalledWith('abc-123')
    expect(router.currentRoute.value.path).toBe('/smtp')
  })

  it('stays on the event when the server refuses the delete', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true))
    removeById.mockResolvedValueOnce(false)

    const router = await clickDelete()

    expect(removeById).toHaveBeenCalledWith('abc-123')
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
