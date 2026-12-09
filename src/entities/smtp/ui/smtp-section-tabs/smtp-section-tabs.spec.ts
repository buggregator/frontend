import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { smtpRulesOn } from '../../lib/use-smtp-rules'
import SmtpSectionTabs from './smtp-section-tabs.vue'

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div/>' } }] })

describe('SmtpSectionTabs (#531, design A)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    smtpRulesOn.value = null
  })

  afterEach(() => vi.unstubAllGlobals())

  it('Inbox and «Rules · N on», links to the two views', async () => {
    const rules = [{ id: 'a', enabled: true }, { id: 'b', enabled: false }, { id: 'c', enabled: true }]
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify({ data: rules })))))
    const wrapper = mount(SmtpSectionTabs, { props: { current: 'inbox', mails: 6 }, global: { plugins: [router] } })
    await flushPromises()
    const links = wrapper.findAll('a')
    expect(links.map((a) => a.attributes('href'))).toEqual(['/smtp', '/smtp/rules'])
    expect(links[0].text()).toContain('Inbox')
    expect(links[1].text()).toContain('Rules · 2 on')
  })

  it('an older server without rules: just «Rules»', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{}', { status: 404 }))))
    const wrapper = mount(SmtpSectionTabs, { props: { current: 'rules' }, global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.findAll('a')[1].text()).toBe('Rules')
  })
})
