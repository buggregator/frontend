import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { reloadSentryFilters, useSentryFilters, type SentryTab } from '@/entities/sentry'
import { useEventsStore } from '@/shared/stores'
import SentryBar from './sentry-bar.vue'

describe('SentryBar', () => {
  let unmount = () => {}
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    reloadSentryFilters()
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {}
    }))
  })
  afterEach(() => {
    unmount()
    vi.unstubAllGlobals()
  })

  const render = async (tab: SentryTab, path = '/') => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { template: '<div/>' } }]
    })
    await router.push(path)
    const w = mount(SentryBar, { props: { tab }, global: { plugins: [router] } })
    unmount = () => w.unmount()
    await flushPromises()
    return { w, router, ids: () => w.findAll('.bar-filter').map((f) => f.attributes('data-filter')) }
  }

  it('the exceptions timeline is the event feed: its fields and a search; the groups have neither', async () => {
    const { w, ids } = await render('exceptions')
    expect(ids()).toEqual(['exceptionsLevel', 'host', 'env'])
    await w.get('.search-field__input').setValue('Payment')
    expect(useEventsStore().searchQuery).toBe('Payment')

    await w.get('[data-test="view-tab-grouped"]').trigger('click')
    await flushPromises()
    expect(ids()).toEqual(['exceptionsLevel'])
    expect(w.find('.search-field').exists()).toBe(false)
  })

  it('a view switch on Exceptions and Traces only; the period once on each', async () => {
    for (const [tab, views] of [['exceptions', 2], ['traces', 2], ['logs', 0], ['feedback', 0]] as const) {
      const { w } = await render(tab)
      expect(w.findAll('[data-test^="view-tab-"]')).toHaveLength(views)
      expect(w.findAll('[data-test="period-select"]')).toHaveLength(1)
      w.unmount()
    }
  })

  it('Traces: Reset takes off the source and the service of a map link', async () => {
    useSentryFilters().source = 'otel'
    const { w, router, ids } = await render('traces', '/?service=checkout')
    expect(ids()).toEqual(['source', 'service'])
    await w.get('[data-test="filter-reset"]').trigger('click')
    await flushPromises()
    expect(useSentryFilters().source).toBe('')
    expect(router.currentRoute.value.query).toEqual({ view: 'list' })
  })
})
