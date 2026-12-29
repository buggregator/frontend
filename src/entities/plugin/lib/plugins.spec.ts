import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import type { ServerEvent } from '@/shared/types'
import { pluginFileMock } from '../mocks/plugin-files'
import { caughtGroups, caughtRequest, requestsLike } from './caught-json'
import { notTakenWhy, pluginMark, pluginUse, takesLines } from './plugin-state'
import { usePluginDraft } from './use-plugin-draft'
import { usePlugins } from './use-plugins'

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }))
const dump = (uuid: string, timestamp: number, payload: object = {}, request: object = {}) =>
  ({
    uuid, timestamp, type: 'http-dump',
    payload: { request: { method: 'POST', uri: '/webhooks/orders', body: '{"a":1}', headers: {}, ...request }, ...payload }
  }) as unknown as ServerEvent<unknown>

const inScope = <T>(fn: () => T): T => effectScope().run(fn)!

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('the state of a plugin in words', () => {
  it.each([
    [{}, 'ok', 'Works'],
    [{ failed: 3, last_error: { message: 'x', at: '', event: '' } }, 'warn', 'Failed 3 times'],
    [{ failed: 1, last_error: { message: 'x', at: '', event: '' } }, 'warn', 'Failed once'],
    [{ state: 'error' as const }, 'err', 'Does not work'],
    [{ state: 'paused' as const, paused_until: '2026-12-29T19:06:00' }, 'warn', 'Paused until 19:06:00'],
    [{ state: 'stopped' as const }, 'err', 'Stopped'],
    [{ state: 'off' as const, last_error: { message: 'x', at: '', event: '' } }, 'off', 'Off']
  ])('%o', (over, tone, text) => {
    expect(pluginMark({ ...pluginFileMock, ...over })).toMatchObject({ tone, text })
  })

  it.each([
    [{ jsonrpc: '2.0' }, 'with jsonrpc = 2.0 in the JSON'],
    [{ 'alerts.0.version': '1.2.3' }, 'with alerts[0].version = 1.2.3 in the JSON']
  ])('a value keeps its dots: %o', (body, line) => {
    expect(takesLines({ has_match: false, takes: { body } })).toEqual([line])
  })

  it('what it takes, how much it is used, why it took nothing', () => {
    expect(takesLines({ has_match: true, takes: { method: 'POST', path: '/a', headers: { 'x-sig': true }, body: { object: 'event', live: false, 'alerts.0.status': true } } }))
      .toEqual([
        'POST /a', 'with the header x-sig', 'with object = event in the JSON', 'with live = false in the JSON',
        'with alerts[0].status in the JSON', 'and only if its own check (match) says yes'
      ])
    expect(takesLines({ has_match: false, takes: null })).toEqual([])
    expect(pluginUse({ ...pluginFileMock, taken: 0 })).toBe('no cards yet')
    expect(pluginUse({ ...pluginFileMock, taken: 1, last_taken_at: null })).toBe('1 card')
    // The server says the same of a header with another value.
    expect(notTakenWhy('headers.x-github-event')).toContain('or has another value')
    expect(notTakenWhy('body.data.object.id')).toContain('data.object.id')
  })
})

describe('caught JSON', () => {
  it('is a request a plugin could get: not proxied, not mocked, not cut, with JSON', () => {
    expect(caughtRequest(dump('a', 1, {}, { uri: 'webhooks/x?y=1' }))).toMatchObject({ path: '/webhooks/x', isMarked: false })
    expect(caughtRequest(dump('a', 1, { proxy: true }))).toBeNull()
    expect(caughtRequest(dump('a', 1, { mock: {} }))).toBeNull()
    expect(caughtRequest(dump('a', 1, {}, { body_truncated: true }))).toBeNull()
    expect(caughtRequest(dump('a', 1, {}, { body: '"text"' }))).toBeNull()
  })

  it('knows a sender that named the type itself', () => {
    const marked = (headers: object) => caughtRequest(dump('a', 1, {}, { headers }))?.isMarked
    expect(marked({ 'X-Buggregator-Event': ['http-dump'] })).toBe(true)
    expect(marked({ Authorization: [`Basic ${btoa('http-dump:shop')}`] })).toBe(true)
    expect(marked({ Authorization: [`Basic ${btoa('me:secret')}`] })).toBe(false)
  })

  it('by method and path; a request a plugin failed on is not without one', () => {
    const events = [
      dump('old', 1), dump('new', 5), dump('other', 3, {}, { uri: '/deploy' }),
      dump('failed', 9, { plugin_error: { plugin: 'x' } }, { uri: '/x' })
    ]
    expect(caughtGroups(events).map((g) => [g.place, g.count, g.last.id])).toEqual([
      ['POST /webhooks/orders', 2, 'new'], ['POST /deploy', 1, 'other']
    ])
    expect(requestsLike(events, caughtRequest(events[0])!).map((r) => r.id)).toEqual(['old', 'new'])
  })
})

describe('usePlugins', () => {
  const listing = (plugins = [pluginFileMock]) => ({ enabled: true, dir: '/plugins', api: 1, plugins })

  it('an older server answers with the page itself; a 500 is an error', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<!doctype html>'))))
    const { state, load } = inScope(() => usePlugins())
    await load()
    expect(state.value).toBe('unsupported')
    vi.stubGlobal('fetch', vi.fn(() => json({ error: 'x' }, 500)))
    await load()
    expect(state.value).toBe('error')
  })

  it('a list on screen stays ready when the next load is lost', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json(listing())))
    const { plugins, state, load } = inScope(() => usePlugins())
    await load()
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('lost'))))
    await load()
    expect(state.value).toBe('ready')
    expect(plugins.value).toHaveLength(1)
  })

  it('an answer asked before a switch does not turn it back', async () => {
    let answerList = (_: Response) => {}
    vi.stubGlobal('fetch', vi.fn(() => json(listing())))
    const { plugins, load, refresh, turn } = inScope(() => usePlugins())
    await load()
    vi.stubGlobal('fetch', vi.fn((url: string) =>
      url.endsWith('/off')
        ? json({ ...pluginFileMock, state: 'off' })
        : new Promise<Response>((resolve) => { answerList = resolve })
    ))
    const late = refresh()
    await turn('stripe', false)
    answerList(new Response(JSON.stringify(listing())))
    await late
    expect(plugins.value[0].state).toBe('off')
  })
})

describe('usePluginDraft', () => {
  const card = { taken: true, why: '', card: { title: 't', labels: [], blocks: [] }, error: '', warnings: [], duration_ms: 1 }
  const draftOf = () => {
    const name = ref('orders')
    const source = ref('return {}')
    const samples = ref([{ id: 'a', label: 'a' }, { id: 'b', label: 'b' }])
    return { name, source, ...inScope(() => usePluginDraft({ name, source, samples })) }
  }

  it('runs on every request once typing stops, and only the newest text counts', async () => {
    vi.useFakeTimers()
    const answers: ((r: Response) => void)[] = []
    const fetch = vi.fn(() => new Promise<Response>((resolve) => { answers.push(resolve) }))
    vi.stubGlobal('fetch', fetch)
    const { source, outcomes, verdict, isTrying } = draftOf()
    source.value = 'one'
    await vi.advanceTimersByTimeAsync(400)
    expect(fetch).toHaveBeenCalledTimes(2)
    source.value = 'two'
    await vi.advanceTimersByTimeAsync(400)
    const reply = (i: number, body: object) => answers[i](new Response(JSON.stringify(body)))
    reply(2, card)
    reply(3, { ...card, card: null, error: 'x' })
    await vi.advanceTimersByTimeAsync(0)
    reply(0, { ...card, card: null })
    reply(1, { ...card, card: null })
    await vi.advanceTimersByTimeAsync(0)
    expect(verdict.value).toEqual({ total: 2, cards: 1 })
    expect(Object.keys(outcomes.value)).toEqual(['a', 'b'])
    expect(isTrying.value).toBe(false)
  })

  it('a taken name asks first; the question goes with the next change', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ error: 'the plugin "orders" exists' }, 409)))
    const { name, save, isNameTaken, saveError } = draftOf()
    expect(await save(false)).toBeNull()
    expect(isNameTaken.value).toBe(true)
    name.value = 'orders-2'
    await flushPromises()
    expect(isNameTaken.value).toBe(false)
    vi.stubGlobal('fetch', vi.fn(() => json({ error: 'not saved, the plugin does not load' }, 422)))
    await save(false)
    expect(saveError.value).toContain('does not load')
  })

  it('plugins that are off are no taken name', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ error: 'plugins are switched off (plugins.enabled, PLUGINS_ENABLED)' }, 409)))
    const { save, isNameTaken, saveError } = draftOf()
    await save(false)
    expect(isNameTaken.value).toBe(false)
    expect(saveError.value).toContain('switched off')
  })
})
