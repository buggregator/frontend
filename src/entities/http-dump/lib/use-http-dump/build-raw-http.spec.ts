import { describe, expect, it } from 'vitest'
import type { HttpDump } from '../../types'
import { buildRawHttp } from './build-raw-http'

const raw = (uri: string) =>
  buildRawHttp({ method: 'POST', uri, headers: { Accept: ['*/*'] }, body: '{}' } as unknown as HttpDump['request'])

describe('HTTP dump as text', () => {
  // Servers before 2.24 stored the path without its leading «/».
  it.each(['webhooks/payments', '/webhooks/payments'])('%s is shown with one leading slash', (uri) => {
    expect(raw(uri)).toBe('POST /webhooks/payments HTTP/1.1\nAccept: */*\n\n{}')
  })

  it('the root path is «/»', () => {
    expect(raw('')).toMatch(/^POST \/ HTTP/)
    expect(raw('/')).toMatch(/^POST \/ HTTP/)
  })
})
