import { describe, expect, it } from 'vitest'
import type { HttpDump } from '../../types'
import { bodyLost, replayDraft, replayInput, validateReplay } from './replay-draft'

const dump = (request: Partial<HttpDump['request']> = {}, extra: Partial<HttpDump> = {}) =>
  ({
    host: 'api.test',
    proxy: true,
    url: 'https://api.test/v1/pay?x=1',
    request: {
      method: 'post',
      uri: '/v1/pay',
      headers: { Host: ['api.test'], 'Content-Length': ['2'], 'X-Buggregator-Project': ['a'], Accept: ['a/b', 'c/d'], Authorization: ['Bearer 1'] },
      body: '{}',
      query: {},
      ...request
    },
    ...extra
  }) as HttpDump

const DIRECT = { proxy: undefined, url: undefined }

describe('replay draft', () => {
  it('starts from the captured request, without the headers the server sets itself', () => {
    expect(replayDraft(dump())).toEqual({
      url: 'https://api.test/v1/pay?x=1',
      method: 'POST',
      headers: [{ name: 'Accept', value: 'a/b, c/d' }, { name: 'Authorization', value: 'Bearer 1' }],
      body: '{}'
    })
  })

  it('unchanged: sends nothing, so the server repeats it as captured', () => {
    expect(replayInput(replayDraft(dump()), dump())).toEqual({})
  })

  it('sends only the changes; a removed header is null', () => {
    const d = replayDraft(dump())
    d.method = 'PUT'
    d.body = '{"a":1}'
    d.headers = [{ name: 'authorization', value: 'Bearer 2' }, { name: 'X-New', value: '' }, { name: '', value: '' }]
    expect(replayInput(d, dump())).toEqual({
      method: 'PUT',
      body: '{"a":1}',
      headers: { authorization: 'Bearer 2', 'X-New': '', Accept: null }
    })
  })

  it('a request sent to Buggregator itself has no URL: one must be given', () => {
    const p = dump({}, DIRECT)
    const d = replayDraft(p)
    expect(d.url).toBe('')
    expect(validateReplay(d, p).url).toContain('full URL')
    d.url = ' http://localhost:3000/hook '
    expect(validateReplay(d, p)).toEqual({})
    expect(replayInput(d, p)).toEqual({ url: 'http://localhost:3000/hook' })
  })

  it('a proxied dump without a stored URL: built from its parts', () => {
    const p = dump({ query: { a: ['1', '2'] } }, { url: undefined, scheme: 'https' })
    expect(replayDraft(p).url).toBe('https://api.test/v1/pay?a=1&a=2')
  })

  // Dumps from before the server stored `url` keep the decoded path.
  it.each(['/files/a?b', '/files/a#b', '/files/100%', '/files/a b'])('without a stored URL, %s stays the same resource', (uri) => {
    const p = dump({ uri }, { url: undefined })
    expect(decodeURIComponent(new URL(replayInput(replayDraft(p), p).url!).pathname)).toBe(uri)
  })

  it.each([
    ['mock:shop', false],
    ['http-dump:', false],
    ['mocker:x', true],
    ['alice:mock', true]
  ])('Basic credentials «%s»: listed only when the server sends them', (credentials, listed) => {
    const p = dump({ headers: { authorization: [`Basic ${btoa(credentials)}`] } })
    expect(replayDraft(p).headers).toHaveLength(listed ? 1 : 0)
    expect(replayInput(replayDraft(p), p)).toEqual({})
  })

  it('broken Basic credentials are listed as captured', () => {
    expect(replayDraft(dump({ headers: { Authorization: ['Basic %%%'] } })).headers).toHaveLength(1)
  })

  it('a forwarded mock request goes where the mock forwarded it', () => {
    expect(replayDraft(dump({}, { ...DIRECT, mock: { forwarded: { url: 'http://real.test/a' } } })).url).toBe('http://real.test/a')
  })

  it.each([
    ['cut by the proxy', { body: 'abc\n[truncated]' }, 'abc'],
    ['cut by Trap', { body: 'abc', body_truncated: true }, 'abc'],
    ['binary', { body: 'a\uFFFDb' }, ''],
    ['an upload', { body: '', headers: { 'content-type': ['multipart/form-data; boundary=x'] } }, '']
  ])('a body %s is never sent silently', (_, request, shown) => {
    const p = dump(request)
    const d = replayDraft(p)
    expect(bodyLost(p)).not.toBe('')
    expect(d.body).toBe(shown)
    expect(validateReplay(d, p).body).toBe(shown ? undefined : 'Give the body to send.')
    expect(replayInput({ ...d, body: 'mine' }, p).body).toBe('mine')
    if (shown) expect(replayInput(d, p).body).toBe(shown)
  })

  it('refuses a header without a name, with a space, or set twice', () => {
    const errorOf = (...headers: { name: string; value: string }[]) =>
      validateReplay({ ...replayDraft(dump()), headers }, dump()).headers
    expect(errorOf({ name: '', value: 'x' })).toContain('cannot be empty')
    expect(errorOf({ name: 'a b', value: 'x' })).toContain('spaces')
    expect(errorOf({ name: 'A', value: '1' }, { name: 'a', value: '2' })).toContain('twice')
    expect(errorOf({ name: '', value: '' })).toBeUndefined()
  })
})
