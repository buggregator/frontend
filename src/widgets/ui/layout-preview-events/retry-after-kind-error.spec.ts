import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useEventsApi } from '@/shared/lib/use-events/use-events-api'
import { MAX_EVENTS_COUNT } from '@/shared/stores'
import LayoutPreviewEvents from './layout-preview-events.vue'

const sms = Array.from({ length: MAX_EVENTS_COUNT }, (_, i) => ({ uuid: `s${i}`, type: 'sms', project: 'default', timestamp: 1000 + i, payload: {} }))
let gate: Promise<void> | null = null
let kindFails = true
const server = {
  getEventsAll: vi.fn(async () => { if (gate) await gate; return sms }),
  getEventsOfKind: vi.fn(async (ask: { limit: number }) => {
    if (kindFails) throw new Error('down')
    return { events: [{ uuid: 'r1', type: 'ray', project: 'default', timestamp: 5, payload: {} }], limit: ask.limit }
  }),
}
vi.mock('@/shared/lib/use-api-transport', () => ({ useApiTransport: () => server }))
vi.mock('@/shared/lib/use-api-transport/use-api-transport', () => ({ useApiTransport: () => server }))
vi.mock('../event-card-mapper', () => ({ EventCardMapper: { template: '<div class="card"/>' } }))

const settle = async () => { for (let i = 0; i < 4; i++) { await flushPromises(); await vi.dynamicImportSettled() } }

it('Try again after the list of one kind failed: loading, not «No Ray events yet»', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  setActivePinia(createPinia())
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', name: 'home', component: { template: '<div/>' } }] })
  const w = mount(LayoutPreviewEvents, { props: { type: 'ray', title: '' } as never, global: { plugins: [router] } })
  await useEventsApi().getAll()
  await settle()
  expect(w.text()).toContain('Could not load events')
  let go = () => {}
  gate = new Promise((r) => (go = r)); kindFails = false
  void useEventsApi().getAll()
  await settle()
  const during = w.text()
  const skeleton = w.find('[aria-label="Loading events"]').exists()
  go(); gate = null
  await settle()
  expect(during).not.toContain('No Ray events yet')
  expect(skeleton).toBe(true)
})
