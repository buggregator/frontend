import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { ALL_PROJECTS, useEventsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import FeedControls from './feed-controls.vue'

const clear = vi.fn()
const pinnedIds = ref<string[]>([])

vi.mock('@/shared/lib/use-events', async () => ({
  clearedText: (await import('@/shared/lib/use-events/cleared-text')).clearedText,
  useEvents: () => ({
    events: {
      items: computed(() => [
        { uuid: 'a', type: 'smtp' },
        { uuid: 'b', type: 'smtp' },
        { uuid: 'c', type: 'sentry' },
      ]),
      clear,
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
    clear.mockClear()
    pinnedIds.value = []
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('asks nothing and says what went', async () => {
    const confirm = vi.fn()
    vi.stubGlobal('confirm', confirm)

    await clickClear(ALL_EVENT_TYPES)
    await clickClear(EventTypes.Smtp)

    expect(clear.mock.calls).toEqual([
      ['Events cleared', undefined],
      ['SMTP events cleared', 'smtp']
    ])
    expect(confirm).not.toHaveBeenCalled()
  })

  it('says so when Clear reaches every project, and that favorites stay', async () => {
    useEventsStore().setAvailableProjects([
      { key: 'shop', name: 'Shop', is_default: true },
      { key: 'mobile', name: 'Mobile', is_default: false }
    ])
    useEventsStore().setActiveProjectKey(ALL_PROJECTS)
    pinnedIds.value = ['a']

    await clickClear(ALL_EVENT_TYPES)

    expect(clear).toHaveBeenCalledWith('Events of every project cleared, favorites stay', undefined)
    sessionStorage.clear()
  })
})
