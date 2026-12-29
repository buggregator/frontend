import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import type { ServerEvent } from '@/shared/types'
import { failedMessageMock, pluginFileMock, portPluginMock } from '../mocks'
import type { PluginListen, PluginSample } from '../types'
import { caughtRequest } from './caught-json'
import { leadText } from './plugin-event'
import { isPort, isPortPlugin, portLine, suggestPort, whyPortClosed } from './plugin-port'
import { pluginMark } from './plugin-state'
import { usePluginDraft } from './use-plugin-draft'
import { wireBytes } from './wire-bytes'

const listen = portPluginMock.listen!

describe('bytes of a port', () => {
  it('text is text, with its size in bytes', () => {
    expect(wireBytes('UElORw0K')).toMatchObject({ size: 6, text: 'PING\r\n', isCut: false })
    expect(wireBytes('0J/RgNC40LLQtdGC')).toMatchObject({ size: 12, text: 'Привет' })
  })

  it.each([['AARQSU5H', 'a control byte'], ['QULD', 'ends inside a character'], ['//4=', 'not UTF-8']])('%s is hex: %s', (base64) => {
    expect(wireBytes(base64).text).toBeNull()
  })

  it('a dump: place, digits, signs', () => {
    expect(wireBytes('AARQSU5H').hex).toBe(`0000  ${'00 04 50 49 4e 47'.padEnd(47)}  ..PING`)
  })

  it('nothing, and what is no base64', () => {
    expect(wireBytes()).toMatchObject({ size: 0, hex: '' })
    expect(wireBytes('%%').size).toBe(0)
  })

  it('a long one is cut, also through a character', () => {
    const long = wireBytes(btoa(`a${'\xd0\x9f'.repeat(9000)}`))
    expect(long).toMatchObject({ size: 18001, isCut: true })
    expect(long.text).toHaveLength(8192)
  })
})

describe('the port of a plugin in words', () => {
  it.each<[Partial<PluginListen>, string]>([
    [{ reason: 'plugin', by: 'logs' }, 'The plugin «logs» has port 5140 already.'],
    [{ reason: 'server', by: 'smtp' }, 'Buggregator itself uses port 5140 (smtp).'],
    [{ reason: 'taken' }, 'Another program uses port 5140.'],
    [{ reason: 'denied' }, 'Ports below 1024 need extra rights'],
    [{ reason: 'other' }, 'The system did not open port 5140.']
  ])('%o', (over, words) => {
    const closed = { ...listen, open: false, ...over }
    expect(whyPortClosed(closed)).toContain(words)
    expect(pluginMark({ ...portPluginMock, state: 'error', listen: closed }).text).toBe('Port is not open')
  })

  it('open, off, not open', () => {
    expect(portLine(portPluginMock)).toBe('5140, open')
    expect(portLine({ state: 'off', listen: { ...listen, open: false } })).toBe('5140, closed while the plugin is off')
    expect(portLine({ state: 'error', listen: { ...listen, open: false } })).toBe('5140, not open')
  })

  it('a file that does not load is known by its text', () => {
    expect(isPortPlugin(portPluginMock)).toBe(true)
    expect(isPortPlugin({ state: 'error' }, 'return {\n  listen = { port = 1 },')).toBe(true)
    expect(isPortPlugin({ state: 'error' }, 'return {\n  -- listen = 1\n  takes = {},')).toBe(false)
    // One that loads and has no `listen` reads requests, whatever its text says.
    expect(isPortPlugin({ state: 'off', error: 'syntax error' }, 'return {\n  listen = { port = 1 },')).toBe(true)
    expect(isPortPlugin({ state: 'ok' }, 'local listen = req.body.listen')).toBe(false)
  })

  it('a free port to begin with', () => {
    expect(suggestPort([{ listen: { ...listen, port: 4010 } }, pluginFileMock])).toBe(4011)
    expect([0, 65536, 1.5, NaN, null].some(isPort)).toBe(false)
    expect(isPort(65535)).toBe(true)
  })
})

it('a failed message says it in plain words in the feed, and is no caught request', () => {
  expect(leadText(failedMessageMock.payload)).toBe('The plugin could not read it. Its bytes are kept.')
  const json = { ...failedMessageMock.payload.request, body: '{"a":1}' }
  expect(caughtRequest({ ...failedMessageMock, payload: { request: json } } as unknown as ServerEvent<unknown>)).toBeNull()
})

describe('a try-out on bytes', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends what was typed, leaves out what is empty, and one bad message is not «reads it»', async () => {
    setActivePinia(createPinia())
    const sent: object[] = []
    const message = { card: null, error: '', warnings: [], close: false }
    vi.stubGlobal('fetch', vi.fn(async (_: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body))
      sent.push(body)
      const messages = [message, { ...message, error: body.hex ? 'x' : '' }]
      return new Response(JSON.stringify({ taken: true, why: '', card: null, error: '', warnings: [], duration_ms: 1, messages }))
    }))
    const samples = ref<PluginSample[]>([
      { id: 'e1', label: '' }, { id: 'a', label: '', input: { hex: '00' } }, { id: 'b', label: '', input: { text: '' } }
    ])
    const { tryAll, verdict } = effectScope().run(() =>
      usePluginDraft({ name: ref('p'), source: ref('return {}'), samples })
    )!
    await tryAll()
    expect(sent).toEqual([
      { name: 'p', source: 'return {}', event: 'e1' }, { name: 'p', source: 'return {}', hex: '00' }
    ])
    expect(verdict.value).toEqual({ total: 2, cards: 1 })
  })
})
