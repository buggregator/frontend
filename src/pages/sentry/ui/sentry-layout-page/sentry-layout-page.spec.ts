import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import SentryLayoutPage from './sentry-layout-page.vue'

const sentryCount = ref(0)
const routeName = ref('sentry-exceptions')

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ getItemsCount: computed(() => () => sentryCount.value) })
}))
vi.mock('vue-router', () => ({ useRoute: () => ({ get name() { return routeName.value } }) }))
// The real button is an async wrapper: replaced so the test sees it at once.
vi.mock('@/widgets/ui', async (orig) => ({
  ...(await orig<object>()),
  SetupHelpButton: { props: ['sectionId'], template: '<button class="help-stub" :data-section="sectionId" />' },
}))

const render = () =>
  mount(SentryLayoutPage, {
    global: {
      stubs: {
        LayoutBase: { template: '<div><slot name="header" /><slot /></div>' },
        LayoutSidebar: true,
        RouterView: true,
        RouterLink: RouterLinkStub,
        SentrySubNav: { props: ['current'], template: '<nav class="tabs-stub" :data-current="current" />' },
        SentryBar: { props: ['tab'], template: '<div class="bar-stub" :data-tab="tab" />' }
      }
    }
  })

const flush = () => new Promise((r) => setTimeout(r))

describe('SentryLayoutPage header (#6737 A)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    sentryCount.value = 0
    routeName.value = 'sentry-exceptions'
  })
  afterEach(() => vi.clearAllMocks())

  it('one row: crumbs, the sections, «How to set up»; the bar of the list under it', async () => {
    sentryCount.value = 3
    const w = render()
    await flush()
    const row = w.get('.app-header__row')
    expect(row.find('.tabs-stub').attributes('data-current')).toBe('exceptions')
    expect(row.get('.app-header__actions').findAll('button').map((e) => e.classes()[0])).toEqual(['help-stub'])
    expect(w.find('[data-test="app-header-toolbar"]').exists()).toBe(false)
    expect(w.get('.bar-stub').attributes('data-tab')).toBe('exceptions')
  })

  it('the sections stay in row 1 on every width (no second copy under the header)', () => {
    const w = render()
    expect(w.findAll('.tabs-stub')).toHaveLength(1)
    expect(w.find('.sentry-layout__phone-tabs').exists()).toBe(false)
  })

  it('no Sentry events: no «How to set up»; trace page: row 2 is left to the trace page', async () => {
    routeName.value = 'sentry-trace-detail'
    const w = render()
    const header = w.get('header')
    await flush()

    expect(header.find('.help-stub').exists()).toBe(false)
    expect(w.find('.bar-stub').exists()).toBe(false)
    expect(header.find('[data-test="app-header-toolbar"]').exists()).toBe(true)
    expect(header.find('.tabs-stub').attributes('data-current')).toBe('traces')
  })

  it('Crons and a cron job: the Crons tab, its own setup help even before any Sentry event, the bar is its page’s', () => {
    for (const name of ['sentry-crons', 'sentry-cron-job']) {
      routeName.value = name
      const w = render()
      const header = w.get('header')
      expect(header.find('.tabs-stub').attributes('data-current')).toBe('crons')
      expect(header.get('.help-stub').attributes('data-section')).toBe('crons')
      expect(w.find('.bar-stub').exists()).toBe(false)
    }
  })

  it('Queues and a queue job: the Queues tab, its own setup help, the bar is its page’s', () => {
    for (const name of ['sentry-queues', 'sentry-queue-job']) {
      routeName.value = name
      const w = render()
      const header = w.get('header')
      expect(header.find('.tabs-stub').attributes('data-current')).toBe('queues')
      expect(header.get('.help-stub').attributes('data-section')).toBe('queues')
      expect(w.find('.bar-stub').exists()).toBe(false)
    }
  })
})
