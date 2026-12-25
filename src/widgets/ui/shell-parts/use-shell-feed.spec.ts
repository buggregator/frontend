import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useEventsStore } from '@/shared/stores'
import { useShellFeed } from './use-shell-feed'

vi.mock('@/shared/lib/use-events', () => ({ useEvents: () => ({ events: { getAll: vi.fn() } }) }))

const reload = () => {
  setActivePinia(createPinia())
  return mount({ setup: () => (useShellFeed(), () => null) })
}
beforeEach(() => sessionStorage.clear())

// Whatever page has the search field: Broadcast has no list with filters in the address.
it('the search is there again after a reload, and a cleared one is not', async () => {
  const first = reload()
  useEventsStore().searchQuery = 'timeout'
  await nextTick()
  first.unmount()
  const second = reload()
  expect(useEventsStore().searchQuery).toBe('timeout')
  useEventsStore().searchQuery = ''
  await nextTick()
  second.unmount()
  reload()
  expect(useEventsStore().searchQuery).toBe('')
})
