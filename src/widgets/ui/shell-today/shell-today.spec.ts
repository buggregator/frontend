import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import ShellToday from './shell-today.vue'

const page = { template: '<i />' }
const routes = Object.values(RouteName).map((name) => ({ path: `/${name}`, name, component: page }))

const render = async (name: RouteName | undefined, props: object, slots = {}) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [...routes, { path: '/:rest(.*)*', component: page }]
  })
  await router.push(name ? { name } : '/a/b/c')
  const w = mount(ShellToday, {
    props: { title: 'Title', ...props },
    slots,
    global: {
      plugins: [router],
      stubs: {
        LayoutSidebar: true,
        LayoutBase: {
          props: ['heading'],
          template: '<div :data-heading="heading"><slot name="header" /><slot /></div>'
        }
      }
    }
  })
  const crumbs = w.find('nav[aria-label="Breadcrumb"]')
  return { w, crumbs: crumbs.exists() ? crumbs.text().replace(/\s+/g, ' ') : null }
}

describe('ShellToday: the header', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it.each([
    [RouteName.Home, { title: 'All events' }, 'Home'],
    [RouteName.EventList, { title: 'SMTP' }, 'Home/SMTP'],
    [
      RouteName.EventPage,
      { title: 'abc', crumbs: [{ label: 'SMTP', to: '/smtp' }] },
      'Home/SMTP/abc'
    ],
    [RouteName.Traces, { title: 'Traces' }, 'Home/Observe/Traces'],
    [
      RouteName.SentryQueueJob,
      { title: 'SendOrderMail', crumbs: [{ label: 'Queues' }] },
      'Home/Queues/SendOrderMail'
    ],
    [
      RouteName.SentryTraceDetail,
      { title: 'checkout.pay', crumbs: [{ label: 'Traces', to: '/traces' }] },
      'Home/Traces/checkout.pay'
    ],
    [RouteName.SmtpRules, { title: 'Rules', crumbs: [{ label: 'Mail' }] }, 'Home/Mail'],
    [RouteName.NotFound, { title: 'Page not found' }, 'Page not found'],
    [undefined, { title: 'Page not found' }, 'Page not found']
  ])('%s: «%s» reads %s', async (name, props, text) => {
    expect((await render(name, props)).crumbs?.replace(/ ?\/ ?/g, '/')).toBe(text)
  })

  it('Mock server and Xdebug: the title in the header is the h1, no second one', async () => {
    const { w } = await render(RouteName.Xdebug, { title: 'Xdebug' })
    expect(w.get('h1').text()).toBe('Xdebug')
    expect(w.attributes('data-heading')).toBe('')
    const logs = await render(RouteName.Logs, { title: 'Logs' })
    expect(logs.w.attributes('data-heading')).toBe('Logs')
  })

  it('menu variant C: Logs is a tab of «Observability»', async () => {
    useSettingsStore().navVariant = 'c'
    expect((await render(RouteName.Logs, { title: 'Logs' })).crumbs).toContain('Observability')
  })

  it('menu variant C: a trace keeps its name, the tab stands before it', async () => {
    useSettingsStore().navVariant = 'c'
    const { crumbs } = await render(RouteName.SentryTraceDetail, {
      title: 'checkout.pay',
      crumbs: [{ label: 'Traces', to: '/traces' }]
    })
    expect(crumbs?.replace(/ ?\/ ?/g, '/')).toBe('Home/Observability/Traces/checkout.pay')
  })

  it('the count, filtered or not; the pause first of the actions', async () => {
    useEventsStore().pause()
    const { w } = await render(
      RouteName.EventList,
      { count: { shown: 13, total: 500 } },
      { controls: '<button>Clear</button>' }
    )
    expect(w.get('[data-test="header-count"]').text()).toBe('13 of 500')
    expect(
      w
        .findAll('.app-header__actions button')
        .map((b) => b.text())
        .at(-1)
    ).toBe('Clear')
    expect(w.get('.app-header__actions button').attributes('data-test')).toBe('pause-button')
  })

  it('a screen of its own has no header', async () => {
    const { w } = await render(RouteName.Home, { headless: true })
    expect(w.find('header').exists()).toBe(false)
  })
})
