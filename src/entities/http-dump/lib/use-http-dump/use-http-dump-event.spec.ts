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

  it('the answer of the mock server is a response', () => {
    const mock = { status: 402, headers: { 'Content-Type': 'application/json' }, body: '{"error":"x"}' }
    const own = read({ request, mock })
    expect(own.response.value).toMatchObject({ status_code: 402, body: '{"error":"x"}' })
    expect(own.responseContentType.value).toBe('application/json')
  })

  it('passed on: the answer of the API, or the 502 of the mock server when the API gave none', () => {
    const mock = { status: 502, headers: {}, body: 'e', forwarded: { url: 'https://a', error: 'refused' } }
    expect(read({ request, mock }).response.value).toMatchObject({ status_code: 502, body: 'e' })
    const response = { status_code: 201, headers: {}, body: 'real' }
    expect(read({ request, mock: { ...mock, status: 201 }, response }).response.value).toMatchObject(response)
  })

  it('a cut answer of the mock server says its whole size', () => {
    const mock = { status: 200, headers: {}, body: 'a'.repeat(65536), body_size: 300_000, body_truncated: true }
    const { responseBodySize, responseCut } = read({ request, mock })
    expect(responseBodySize.value).toBe('293.0 KB')
    expect(responseCut.value).toBe('Body cut at 64.0 KB of 293.0 KB')
    expect(read({ request, mock: { ...mock, body: 'a', body_size: 1, body_truncated: false } }).responseCut.value).toBeNull()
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
