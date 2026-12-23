import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { proxyRulesOn } from '../../lib'
import HttpSectionTabs from './http-section-tabs.vue'

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div/>' } }] })

const mountTabs = async (answer: string, current: 'requests' | 'rules' = 'requests') => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(answer))))
  const w = mount(HttpSectionTabs, { props: { current, requests: 6 }, global: { plugins: [router] } })
  await flushPromises()
  return w
}

describe('HttpSectionTabs', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    proxyRulesOn.value = null
  })
  afterEach(() => vi.unstubAllGlobals())

  it('Requests and «Proxy rules · N on», links to the two views', async () => {
    const w = await mountTabs(JSON.stringify({ data: [{ enabled: true }, { enabled: false }] }))
    expect(w.findAll('a').map((a) => a.attributes('href'))).toEqual(['/http-dump', '/http-dump/rules'])
    expect(w.findAll('a')[1].text()).toBe('Proxy rules · 1 on')
  })

  it('no rules yet: the tab is there, without a number', async () => {
    const w = await mountTabs('{"data":[]}')
    expect(w.findAll('a')[1].text()).toBe('Proxy rules')
  })

  it('an older server answers with the page’s HTML: no tabs', async () => {
    const w = await mountTabs('<!doctype html><html></html>')
    expect(w.find('a').exists()).toBe(false)
  })
})
