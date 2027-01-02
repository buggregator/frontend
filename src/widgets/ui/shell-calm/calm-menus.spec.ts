import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useEventsStore, useProfileStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import CalmMenu from './calm-menu.vue'

const fetched: string[] = []
vi.mock('../menu/project-menu.vue', (original) => {
  fetched.push('projects')
  return original()
})
vi.mock('../menu/user-menu.vue', (original) => {
  fetched.push('user')
  return original()
})
vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { getAll: vi.fn() }, getItemsCount: ref(() => 0) })
}))
vi.mock('@/entities/xdebug/lib', () => ({ useXdebugEnabled: () => ref(false) }))
vi.mock('@/entities/sentry/lib', () => ({ useKindCounts: () => ({ counts: ref(null), stored: ref(null) }) }))

const routes = Object.values(RouteName).map((name) => ({ path: `/${name}`, name, component: { template: '<i/>' } }))

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  setActivePinia(createPinia())
  useSettingsStore().isAuthEnabled = true
  useProfileStore().setProfile({ username: 'Ann Smith', email: 'ann@example.test', avatar: '' })
  const events = useEventsStore()
  events.setAvailableProjects([
    { key: 'default', name: 'Default', is_default: true },
    { key: 'shop', name: 'shop-api', is_default: false }
  ])
  events.setActiveProjectKey('shop')
})
afterEach(() => vi.unstubAllGlobals())

const key = (name: string) =>
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
const menu = (label: string) => document.querySelector(`[role=menu][aria-label="${label}"]`)

// The first fetch of a chunk is slow on a loaded machine.
const wait = (check: () => void) => vi.waitFor(check, { timeout: 4000 })

// One test: a chunk is fetched once.
it('the two menus come when they are wanted, and the first press opens them', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes })
  const wrapper = mount(CalmMenu, { global: { plugins: [router] }, attachTo: document.body })
  await vi.dynamicImportSettled()
  expect(fetched).toEqual([])

  const projects = wrapper.get<HTMLElement>('[data-test=project-switcher]')
  projects.element.focus()
  await wait(() => expect(fetched).toEqual(['projects']))
  expect(menu('Project list')).toBeNull()

  await projects.trigger('click')
  await wait(() => expect(menu('Project list')).not.toBeNull())
  expect(document.activeElement?.textContent).toContain('shop-api')
  key('Escape')
  await wait(() => expect(document.activeElement).toBe(projects.element))
  expect(menu('Project list')).toBeNull()

  const person = wrapper.get<HTMLElement>('[aria-label="Your account"]')
  await person.trigger('pointerenter')
  await wait(() => expect(fetched).toEqual(['projects', 'user']))
  await person.trigger('click')
  await wait(() => expect(document.activeElement?.textContent).toContain('Sign out'))
  key('Escape')
  await wait(() => expect(document.activeElement).toBe(person.element))
  wrapper.unmount()
}, 15_000)
