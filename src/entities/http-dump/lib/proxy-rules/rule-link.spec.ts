import { describe, expect, it } from 'vitest'
import type { HttpDump } from '../../types'
import { ruleFromDump, ruleSeed } from './rule-link'

const dump = (host: string, method: string, uri: string) =>
  ({ host, request: { method, uri } }) as unknown as HttpDump

describe('a rule from a captured request', () => {
  it('goes there and back: host without its port, method, path', () => {
    const link = ruleFromDump(dump('api.stripe.com:443', 'post', '/v1/charges'), 'd1')
    expect(link.path).toBe('/http-dump/rules')
    expect(ruleSeed(link.query)).toEqual({ host: 'api.stripe.com', method: 'POST', path: '/v1/charges' })
  })

  it('a method the rules do not know is ANY; no host, no draft', () => {
    expect(ruleFromDump(dump('a', 'PURGE', ''), 'd1').query).toEqual({ host: 'a', method: 'ANY', path: '/', dump: 'd1' })
    expect(ruleSeed({ rule: 'x' })).toBeNull()
  })
})
