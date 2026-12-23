import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HttpDump } from '../../types'
import HttpReplay from './http-replay.vue'

const payload = (over: Partial<HttpDump> = {}) =>
  ({
    host: 'api.test', proxy: true, url: 'https://api.test/pay',
    request: { method: 'POST', uri: '/pay', headers: { Accept: ['*/*'] }, body: '{}', query: {} },
    ...over
  }) as HttpDump

const answer = (body: unknown, status = 200) => {
  const mock = vi.fn((_url: string, _init: RequestInit) => Promise.resolve(new Response(JSON.stringify(body), { status })))
  vi.stubGlobal('fetch', mock)
  return mock
}

const mountReplay = (p = payload()) =>
  mount(HttpReplay, { props: { eventId: 'u1', payload: p }, global: { stubs: { CodeSnippet: true, RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } } })

const OK = { uuid: 'u2', status_code: 201, headers: {}, body: '{"ok":true}', duration_ms: 12 }

describe('HttpReplay', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    HTMLDialogElement.prototype.showModal = vi.fn()
    HTMLDialogElement.prototype.close = vi.fn()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('says it is a real request and where it goes, then shows the answer and links the new dump', async () => {
    const fetchMock = answer(OK)
    const w = mountReplay()
    await w.get('[data-test="http-replay-open"]').trigger('click')
    expect(w.get('[data-test="http-replay-real"]').text()).toMatch(/real request to api\.test/)
    expect(fetchMock).not.toHaveBeenCalled()
    await w.get('form').trigger('submit')
    await flushPromises()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/http-dump\/u1\/replay$/)
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
    expect(init.body).toBe('{}')
    const shown = w.get('[data-test="http-replay-answer"]')
    expect(shown.text()).toContain('Answered 201')
    expect(shown.get('a').attributes('href')).toBe('/http-dump/u2')
  })

  it('sends the changed URL, headers and body', async () => {
    const fetchMock = answer(OK)
    const w = mountReplay()
    await w.get('[data-test="http-replay-url"]').setValue('https://other.test/pay')
    await w.get('[aria-label="Header 1 value"]').setValue('text/html')
    await w.get('[data-test="http-replay-body"]').setValue('x')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({
      url: 'https://other.test/pay', headers: { Accept: 'text/html' }, body: 'x'
    })
  })

  it('a request sent to Buggregator itself: asks for the URL, sends nothing without it', async () => {
    const fetchMock = answer(OK)
    const w = mountReplay(payload({ proxy: undefined, url: undefined }))
    expect(w.text()).toContain('sent to Buggregator itself')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(w.get('[data-test="http-replay-url"]').attributes('aria-invalid')).toBe('true')
  })

  it('no answer: the error is shown, with the stored dump', async () => {
    answer({ ...OK, status_code: 0, body: '', error: 'connection refused' })
    const w = mountReplay()
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('[data-test="http-replay-answer"]').text()).toMatch(/No answer.*connection refused/s)
  })

  it('403: replay is off; 422: the server’s message at its field', async () => {
    answer({ message: 'replay is off' }, 403)
    const w = mountReplay()
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('[data-test="http-replay-error"]').text()).toContain('turned off')
    answer({ message: 'bad', errors: { url: 'must not hold credentials' } }, 422)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('must not hold credentials')
    expect(w.find('[data-test="http-replay-error"]').exists()).toBe(false)
  })
})
