import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { proxyRulesOn, useHttpDump } from '../../lib'
import { httpDumpMock, httpDumpProxyCutMock, httpDumpProxyErrorMock, httpDumpProxyJsonMock } from '../../mocks'
import type { HttpDump } from '../../types'
import HttpDumpPage from './http-dump-page.vue'

// Loaded on demand: here they are not what is tested.
vi.mock('../http-replay/http-replay.vue', () => ({ __esModule: true, default: { template: '<i data-test="replay" />' } }))
vi.mock('../http-save/http-save.vue', () => ({ __esModule: true, default: { template: '<i data-test="save" />' } }))

const { normalizeHttpDumpEvent } = useHttpDump()
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)', component: { template: '<div/>' } }] })

const page = (mock: { payload: unknown } = httpDumpMock, over: Partial<HttpDump> = {}, useUrlFragment = false) =>
  mount(HttpDumpPage, {
    props: { event: normalizeHttpDumpEvent({ ...mock, payload: { ...(mock.payload as object), ...over } } as never), useUrlFragment },
    global: { plugins: [router] },
    attachTo: document.body
  })
const tabs = (w: ReturnType<typeof page>) => w.findAll('[role="tab"]')
const wrappers: ReturnType<typeof page>[] = []
const open = (...args: Parameters<typeof page>) => {
  const w = page(...args)
  wrappers.push(w)
  return w
}

beforeEach(() => {
  setActivePinia(createPinia())
  proxyRulesOn.value = null
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<!doctype html>'))))
})
afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount())
  window.history.replaceState(null, '', '/')
  proxyRulesOn.value = null
  vi.unstubAllGlobals()
})

describe('HttpDumpPage: a plugin that failed', () => {
  it('says which one and why, as text', () => {
    const w = open(httpDumpMock, { plugin_error: { plugin: 'stripe', message: 'stripe.lua:9: <b>nil</b>' } })
    const note = w.get('[data-test="http-plugin-error"]')
    expect(note.text()).toContain('This request did not become a card.')
    expect(note.text()).toContain('«stripe»')
    expect(note.get('details').attributes('open')).toBeUndefined()
    expect(note.get('details').text()).toContain('stripe.lua:9: <b>nil</b>')
    expect(open().find('[data-test="http-plugin-error"]').exists()).toBe(false)
  })
})

describe('HttpDumpPage: tabs', () => {
  it('Request and Raw; an answered request opens on Response', () => {
    expect(tabs(open()).map((t) => t.text())).toEqual(['Request', 'Raw'])
    const proxied = open(httpDumpProxyJsonMock)
    expect(tabs(proxied).map((t) => t.text())).toEqual(['Response', 'Request', 'Raw'])
    expect(proxied.get('[data-section="response"]').isVisible()).toBe(true)
  })

  it('keeps the tab in the URL fragment', async () => {
    window.history.replaceState(null, '', '/http-dump/1#raw')
    const w = open(httpDumpMock, {}, true)
    expect(w.get('[aria-selected="true"]').text()).toBe('Raw')
    await tabs(w)[0].trigger('click')
    expect(window.location.hash).toBe('#request')
  })

  it('Raw warns about the credentials in the copies', () => {
    expect(open().get('[data-section="raw"]').text()).toContain('Tokens, cookies and passwords')
  })
})

describe('HttpDumpPage: what the server can', () => {
  it('replay, save and rules are there with the proxy rules, not on an older server', async () => {
    const w = open(httpDumpProxyJsonMock)
    await flushPromises()
    expect(w.find('[data-test="http-make-rule"]').exists()).toBe(false)
    expect(w.text()).toContain('Copy cURL')
    proxyRulesOn.value = 0
    await flushPromises()
    expect(w.get('[data-test="http-make-rule"]').attributes('href')).toMatch(/^\/http-dump\/rules\?host=/)
    await vi.waitFor(() => expect(w.find('[data-test="save"]').exists()).toBe(true))
    expect(w.find('[data-test="replay"]').exists()).toBe(true)
  })

  it('no rule for a request that did not go through the proxy', async () => {
    proxyRulesOn.value = 0
    expect(open().find('[data-test="http-make-rule"]').exists()).toBe(false)
  })
})

describe('HttpDumpPage: an answer that broke off', () => {
  const cut = (by: 'server' | 'client', body = 'par') =>
    open(httpDumpProxyCutMock, { response: { status_code: 200, headers: {}, body, cut: { by, error: 'unexpected EOF' } } })
  const NOTE = '[data-section="response"] [data-test="http-cut-answer"]'

  it.each([['server', 'The API broke off'], ['client', 'The app left']] as const)('by the %s: who, the error and the part that came', (by, who) => {
    const w = cut(by)
    expect(w.get(NOTE).text()).toContain(who)
    expect(w.get(NOTE).text()).toContain('unexpected EOF')
    expect(w.get('[data-section="response"]').text()).toContain('par')
    expect(w.get('[data-test="http-status"]').text()).toBe('200, cut off')
    expect(w.text()).not.toContain('No answer from the API')
  })

  it('before any body: does not say the answer had none', () => {
    const text = cut('server', '').get('[data-section="response"]').text()
    expect(text).toContain('Nothing of the body had arrived.')
    expect(text).not.toContain('came without a body')
  })

  it('of a file: does not promise a part the page does not show', () => {
    const w = open(httpDumpProxyCutMock, {
      response: { status_code: 200, headers: { 'Content-Type': ['application/pdf'] }, body: '%PDF-1.7', cut: { by: 'server', error: 'unexpected EOF' } }
    })
    expect(w.get('[data-section="response"]').text()).toContain('not text, so it is not shown')
    expect(w.get(NOTE).text()).toContain('The API broke off')
    expect(w.get(NOTE).text()).not.toContain('Below is the part that had arrived')
  })

  it('a whole answer, or an old dump: no note', () => {
    const w = open(httpDumpProxyJsonMock)
    expect(w.find('[data-test="http-cut-answer"]').exists()).toBe(false)
    expect(w.get('[data-test="http-status"]').text()).toBe('201')
  })
})

describe('HttpDumpPage: who answered', () => {
  it.each([
    ['respond', 'answered', true],
    ['pass', 'let the request through', false],
    ['reset', 'dropped the connection', true],
    ['timeout', 'never answered', true]
  ] as const)('%s: names the rule, what it did and the delay, with a link', (action, text, notAsked) => {
    const w = open(httpDumpProxyErrorMock, { proxy_rule: { rule_id: 'r 1', rule_name: 'Slow bank', action, delay_ms: 800 } })
    const note = w.get('[data-test="http-rule-note"]')
    expect(note.text()).toContain(text)
    expect(note.text()).toContain('800')
    expect(note.text().includes('was not asked')).toBe(notAsked)
    expect(note.get('a').text()).toBe('Slow bank')
    expect(note.get('a').attributes('href')).toMatch(/^\/http-dump\/rules\?rule=r(%20|\+)1$/)
  })

  it('no delay is not mentioned; a failed template is', () => {
    const w = open(httpDumpProxyErrorMock, { proxy_rule: { rule_id: 'a', rule_name: '', action: 'respond', delay_ms: 0, template_error: 'boom' } })
    const text = w.get('[data-test="http-rule-note"]').text()
    expect(text).not.toContain('delay')
    expect(text).toContain('without a name')
    expect(text).toContain('boom')
  })

  it('the mock server: its answer is the response', () => {
    const w = open(httpDumpMock, { mock: { matched: true, status: 402, headers: {}, body: 'card_declined' } })
    expect(w.get('[data-test="http-mock-note"]').text()).toContain('Answered by the mock server')
    expect(w.get('[data-test="http-status"]').text()).toBe('402')
    expect(w.get('[data-section="response"]').text()).toContain('card_declined')
  })

  it('the mock server passed it on and got no answer: the error and the 502 the app got', () => {
    const w = open(httpDumpMock, { mock: { matched: true, status: 502, headers: {}, body: 'mock proxy', forwarded: { url: 'https://api.test/a', error: 'connection refused' } } })
    const note = w.get('[data-test="http-mock-note"]').text()
    expect(note).toContain('No answer from the API')
    expect(note).toContain('https://api.test/a')
    expect(note).toContain('connection refused')
    expect(w.get('[data-test="http-status"]').text()).toBe('502')
    expect(w.get('[data-section="response"]').text()).toContain('mock proxy')
  })

  it('the mock server: a failed template and a cut answer are said', () => {
    const w = open(httpDumpMock, { mock: { matched: true, status: 500, headers: {}, body: 'abc', body_size: 2048, body_truncated: true, template_error: 'no field x' } })
    expect(w.get('[data-test="http-mock-note"]').text()).toContain('no field x')
    expect(w.get('[data-section="response"] [role="note"]').text()).toBe('Body cut at 3 B of 2.0 KB: only its start is shown.')
  })

  it('an answer without a type or a body borrows neither from the request', () => {
    const w = open(httpDumpMock, { response: { status_code: 204, headers: {}, body: '' }, request: { ...(httpDumpMock.payload as unknown as HttpDump).request, headers: { 'Content-Type': ['text/x-asked'] }, body: 'abc' } })
    expect(w.get('header').text()).not.toMatch(/text\/x-asked|3 B/)
  })

  it('a replay shows its full URL and links back to the request it repeats', () => {
    const w = open(httpDumpProxyErrorMock, { proxy: undefined, replayed_from: 'u9' as never, url: 'https://api.test/a?b=1' })
    expect(w.get('h2').text()).toContain('https://api.test/a?b=1')
    expect(w.get('[data-test="http-replayed-from"]').attributes('href')).toBe('/http-dump/u9')
  })
})
