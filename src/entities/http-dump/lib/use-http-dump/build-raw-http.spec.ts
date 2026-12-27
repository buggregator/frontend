import { describe, expect, it } from 'vitest'
import type { HttpDump } from '../../types'
import { buildRawHttp } from './build-raw-http'

const raw = (uri: string, headers: object = {}, extra: object = {}) =>
  buildRawHttp({
    ...extra,
    request: { method: 'POST', uri, headers: { Accept: ['*/*'], ...headers }, body: '{}' }
  } as unknown as HttpDump)

describe('HTTP dump as text', () => {
  // Servers before 2.24 stored the path without its leading «/».
  it.each(['webhooks/payments', '/webhooks/payments'])('%s is shown with one leading slash', (uri) => {
    expect(raw(uri)).toBe('POST /webhooks/payments HTTP/1.1\nAccept: */*\n\n{}')
  })

  it('the root path is «/»', () => {
    expect(raw('')).toMatch(/^POST \/ HTTP/)
    expect(raw('/')).toMatch(/^POST \/ HTTP/)
  })

  it('has the same headers as the cURL command', () => {
    const own = { 'X-Buggregator-Project': ['shop'], 'X-Buggregator-Detected-Type': ['http-dump'] }
    expect(raw('/a', own)).toBe('POST /a HTTP/1.1\nAccept: */*\nX-Buggregator-Project: shop\n\n{}')
    expect(raw('/a', own, { proxy: true })).toBe('POST /a HTTP/1.1\nAccept: */*\n\n{}')
  })
})
