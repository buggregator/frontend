import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { genaiCallMock, genaiStatsMock } from '../mocks'
import { GenAILoadError, genaiParams, useGenAIApi } from './genai-api'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const html = () => new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } })

describe('genaiParams', () => {
  it('sends only what is set, and the period always', () => {
    expect(genaiParams({ window: '24h' }).toString()).toBe('window=24h')
    expect(
      genaiParams({ window: 'all', project: 'shop', provider: 'openai', has_error: 'true', q: 'a b' }).toString()
    ).toBe('window=all&project=shop&provider=openai&has_error=true&q=a+b')
  })
})

describe('useGenAIApi', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => vi.unstubAllGlobals())

  const url = () => new URL(String(fetchMock.mock.calls[0][0]), 'http://x')

  it('lists a page of calls with the total', async () => {
    fetchMock.mockResolvedValue(json({ data: [genaiCallMock], meta: { total: 41, page: 2, limit: 50 } }))
    const page = await useGenAIApi().list({ window: '24h' }, { page: 2, limit: 50 })
    expect(page).toEqual({ rows: [genaiCallMock], total: 41 })
    expect(url().pathname).toBe('/api/genai/calls')
    expect(url().searchParams.get('page')).toBe('2')
  })

  it('reads one call and the totals', async () => {
    fetchMock.mockResolvedValueOnce(json(genaiCallMock)).mockResolvedValueOnce(json(genaiStatsMock))
    const api = useGenAIApi()
    expect((await api.detail('a/b')).id).toBe(genaiCallMock.id)
    expect(url().pathname).toBe('/api/genai/calls/a%2Fb')
    expect((await api.stats({ window: '24h' })).total.calls).toBe(20)
  })

  it('reads chats, one chat, a page of its messages, and totals of whole chats', async () => {
    fetchMock.mockImplementation(async () => json({ data: null, meta: { total: 0 } }))
    const api = useGenAIApi()
    expect(await api.chats({ window: '24h' })).toEqual({ rows: [], total: 0 })
    await api.chat('a/b')
    expect(await api.chatMessages('a/b', 50, 51)).toEqual([])
    await api.stats({ window: '24h' })
    expect(fetchMock.mock.calls.map(([u]) => String(u).replace(/^.*\/genai\//, ''))).toEqual([
      'chats?window=24h&limit=50',
      'chats/a%2Fb',
      'chats/a%2Fb/messages?offset=50&limit=51',
      'stats?window=24h&by=chat'
    ])
  })

  it('says what the server said', async () => {
    fetchMock.mockResolvedValue(json({ message: 'database is locked' }, 500))
    await expect(useGenAIApi().list({ window: '24h' })).rejects.toMatchObject({
      status: 500,
      message: 'The server answered 500: database is locked'
    })
  })

  it('an older server answers with its web page: an error, not a crash', async () => {
    fetchMock.mockResolvedValue(html())
    await expect(useGenAIApi().list({ window: '24h' })).rejects.toThrow(
      new GenAILoadError(200, '', 'This server does not collect LLM calls')
    )
  })

  it('no connection', async () => {
    fetchMock.mockRejectedValue(new TypeError('failed'))
    await expect(useGenAIApi().stats({ window: '24h' })).rejects.toMatchObject({ status: 0 })
  })

  it('clears the selected project only', async () => {
    fetchMock.mockImplementation(async () => json({ status: true }))
    await useGenAIApi().clear('shop')
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE')
    expect(url().search).toBe('?project=shop')
    await useGenAIApi().clear(undefined)
    expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/api\/genai\/calls$/)
  })
})
