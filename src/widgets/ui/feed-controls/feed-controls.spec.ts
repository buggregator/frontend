import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { ALL_PROJECTS, useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import FeedControls from './feed-controls.vue'

const removeAll = vi.fn()
const removeByType = vi.fn()
const pinnedIds = ref<string[]>([])

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({
    events: {
      items: computed(() => [
        { uuid: 'a', type: 'smtp' },
        { uuid: 'b', type: 'smtp' },
        { uuid: 'c', type: 'sentry' },
      ]),
      removeAll,
      removeByType,
    },
    lockedIds: { items: pinnedIds },
  }),
}))

const router = createRouter({
  history: createMemoryHistory(),
  routes: [{ path: '/', name: 'home', component: { template: '<div/>' } }],
})

const clickClear = (type: string) =>
  mount(FeedControls, {
    props: { type, title: 'SMTP' } as never,
    global: { plugins: [router] },
  })
    .get('button[aria-label^="Clear"]')
    .trigger('click')

describe('FeedControls: Clear', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useEventsStore().setActiveProjectKey('shop')
    removeAll.mockClear()
    removeByType.mockClear()
    pinnedIds.value = []
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('does not delete anything when the person cancels', async () => {
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)

    expect(confirm).toHaveBeenCalledOnce()
    expect(removeAll).not.toHaveBeenCalled()
  })

  // No count: the browser holds at most 500 events, the server may hold more.
  it('clears all events of the project after confirmation', async () => {
    const confirm = vi.fn(() => true)
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)

    expect(confirm).toHaveBeenCalledWith('Delete all events in this project? This cannot be undone.')
    expect(removeAll).toHaveBeenCalledOnce()
  })

  it('clears one type after confirmation, naming the type', async () => {
    const confirm = vi.fn(() => true)
    vi.stubGlobal('confirm', confirm)

    await clickClear(EventTypes.Smtp)

    expect(confirm).toHaveBeenCalledWith('Delete all SMTP events in this project? This cannot be undone.')
    expect(removeByType).toHaveBeenCalledWith('smtp')
  })

  it('says so when Clear reaches every project', async () => {
    useEventsStore().setActiveProjectKey(ALL_PROJECTS)
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)

    expect(confirm).toHaveBeenCalledWith('Delete all events in every project? This cannot be undone.')
    sessionStorage.clear()
  })

  it('says that events in favorites stay', async () => {
    pinnedIds.value = ['a']
    const confirm = vi.fn(() => true)
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)

    expect(confirm).toHaveBeenCalledWith(
      'Delete all events in this project? This cannot be undone. Events in favorites stay.',
    )
    expect(removeAll).toHaveBeenCalledOnce()
  })
})
