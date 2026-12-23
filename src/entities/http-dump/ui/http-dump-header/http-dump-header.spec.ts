import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { proxyRulesOn, useHttpDump } from '../../lib'
import { httpDumpProxyErrorMock } from '../../mocks'
import type { HttpDump } from '../../types'
import HttpDumpHeader from './http-dump-header.vue'

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div/>' } }] })

const header = (over: Partial<HttpDump>) => {
  const event = { ...httpDumpProxyErrorMock, payload: { ...httpDumpProxyErrorMock.payload, ...over } }
  return mount(HttpDumpHeader, {
    props: { event: useHttpDump().normalizeHttpDumpEvent(event as never) },
    global: { plugins: [router, createPinia()], stubs: { HttpReplay: true } }
  })
}

describe('HttpDumpHeader: proxy rules and replays', () => {
  afterEach(() => { proxyRulesOn.value = null })

  it.each([
    ['respond', 'answered instead of the real API'],
    ['pass', 'let the request through'],
    ['reset', 'dropped the connection'],
    ['timeout', 'never answered']
  ] as const)('%s: names the rule, what it did and the delay, with a link', (action, text) => {
    const w = header({ proxy_rule: { rule_id: 'r 1', rule_name: 'Slow bank', action, delay_ms: 800 } })
    const note = w.get('[data-test="http-rule-note"]')
    expect(note.text()).toContain(text)
    expect(note.text()).toContain('800')
    expect(note.get('a').text()).toBe('Slow bank')
    expect(note.get('a').attributes('href')).toMatch(/^\/http-dump\/rules\?rule=r(%20|\+)1$/)
  })

  it('no delay is not mentioned; a failed template is', () => {
    const w = header({ proxy_rule: { rule_id: 'a', rule_name: '', action: 'respond', delay_ms: 0, template_error: 'boom' } })
    const text = w.get('[data-test="http-rule-note"]').text()
    expect(text).not.toContain('delay')
    expect(text).toContain('without a name')
    expect(text).toContain('boom')
  })

  it('a replay shows its full URL and links back to the request it repeats', () => {
    const w = header({ proxy: undefined, replayed_from: 'u9' as never, url: 'https://api.test/a?b=1' })
    expect(w.get('.http-dump-header__uri').text()).toBe('https://api.test/a?b=1')
    expect(w.get('[data-test="http-replayed-from"]').attributes('href')).toBe('/http-dump/u9')
  })

  it('no Replay on an older server', async () => {
    const w = header({})
    expect(w.findComponent({ name: 'AsyncComponentWrapper' }).exists()).toBe(false)
    expect(w.text()).not.toContain('Replay')
  })
})
