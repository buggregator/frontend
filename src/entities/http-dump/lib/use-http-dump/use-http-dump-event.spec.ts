import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { HttpDump } from '../../types'
import { statusTone, useHttpDumpEvent } from './use-http-dump-event'

const read = (payload: object) => useHttpDumpEvent(ref({ payload } as unknown as NormalizedEvent<HttpDump>))
const request = { method: 'POST', uri: 'mock/payments', headers: {} }

describe('what the app got', () => {
  it('the tone of a status', () => {
    expect([200, 302, 404, 503].map(statusTone)).toEqual(['ok', 'info', 'warn', 'err'])
  })

  it('the answer of the mock server is a response, unless it passed the request on', () => {
    const mock = { status: 402, headers: { 'Content-Type': 'application/json' }, body: '{"error":"x"}' }
    const own = read({ request, mock })
    expect(own.response.value).toMatchObject({ status_code: 402, body: '{"error":"x"}' })
    expect(own.responseContentType.value).toBe('application/json')
    expect(read({ request, mock: { ...mock, forwarded: { url: 'https://a' } } }).hasResponse.value).toBe(false)
  })

  it('leaves out the port of the scheme, keeps any other', () => {
    const at = (host: string, scheme?: string) => read({ proxy: true, host, scheme, request: { ...request, uri: '/v1' } }).uri.value
    expect(at('api.stripe.com:443', 'https')).toBe('api.stripe.com/v1')
    expect(at('shop:80', 'http')).toBe('shop/v1')
    expect(at('ollama:11434', 'http')).toBe('ollama:11434/v1')
  })
})

// The server keeps the decoded path: decoding it again threw on a lone «%» and
// the whole page of the dump stayed empty.
describe('HTTP dump address with a percent sign', () => {
  const at = (payload: object) =>
    useHttpDumpEvent(ref({ payload } as unknown as NormalizedEvent<HttpDump>)).uri.value

  it('shows a path with a lone %', () => {
    expect(at({ request: { method: 'GET', uri: 'files/100%', headers: {} } })).toBe('/files/100%')
    expect(at({ proxy: true, host: 'api.test', request: { method: 'GET', uri: '/files/100%', headers: {} } })).toBe('api.test/files/100%')
  })

  it('does not decode the path a second time', () => {
    expect(at({ request: { method: 'GET', uri: 'files/a%20b', headers: {} } })).toBe('/files/a%20b')
  })
})
