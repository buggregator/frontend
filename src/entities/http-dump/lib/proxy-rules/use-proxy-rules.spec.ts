import { describe, expect, it } from 'vitest'
import type { ServerEvent } from '@/shared/types'
import { proxyRuleHits, ruledRequests } from './use-proxy-rules'

const event = (uuid: string, ruleId?: string, type = 'http-dump') =>
  ({ uuid, type, payload: ruleId ? { proxy_rule: { rule_id: ruleId } } : {} }) as unknown as ServerEvent<unknown>

describe('requests the proxy rules acted on', () => {
  const events = [event('1', 'a'), event('2'), event('3', 'b'), event('4', 'a'), event('5', 'a', 'smtp')]

  it('only HTTP dumps with a rule, in feed order', () => {
    expect(ruledRequests(events).map((e) => e.uuid)).toEqual(['1', '3', '4'])
  })

  it('counts them per rule', () => {
    expect([...proxyRuleHits(events)]).toEqual([['a', 2], ['b', 1]])
  })
})
