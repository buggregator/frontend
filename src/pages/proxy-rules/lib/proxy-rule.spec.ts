import { describe, expect, it } from 'vitest'
import type { ProxyRule, ProxyRuleInput } from '@/entities/http-dump'
import {
  ruleDelay,
  answerText, answerTone, cleanProxyRule, emptyProxyRule, PROXY_RULE_TEMPLATES, ruleTags, targetText, toInput, validateProxyRule
} from './proxy-rule'

const input = (over: Partial<ProxyRuleInput> = {}): ProxyRuleInput => ({ ...emptyProxyRule(), ...over })
const rule = (over: Partial<ProxyRule> = {}): ProxyRule => ({
  ...emptyProxyRule(), id: 'a', position: 0, source: 'api', read_only: false, ...over
})

describe('proxy rule checks, as the server’s', () => {
  it('a new rule and every template are valid', () => {
    expect(validateProxyRule(emptyProxyRule())).toEqual({})
    PROXY_RULE_TEMPLATES.forEach((t) => expect(validateProxyRule(t.input())).toEqual({}))
  })

  it.each([
    ['host', { host: 'https://a.test' }], ['host', { host: 'a.test/v1' }], ['host', { host: 'u@a.test' }],
    ['path', { path: 'v1' }],
    ['status', { status: 199 }], ['status', { status: 600 }], ['status', { status: Number.NaN }],
    ['delay_ms', { delay_ms: -1 }], ['delay_ms', { delay_ms: 60001 }],
    ['jitter_ms', { jitter_ms: 60001 }], ['jitter_ms', { jitter_ms: 1.5 }],
    ['probability', { probability: 0 }], ['probability', { probability: 101 }],
    ['conditions.0', { conditions: [{ in: 'header' as const, name: '', op: 'exists' as const }] }],
    ['headers', { headers: { 'a b': '1' } }]
  ])('%s refuses %o', (field, over) => {
    expect(Object.keys(validateProxyRule(input(over)))).toEqual([field])
  })

  it.each([
    { status: 200 }, { status: 599 }, { delay_ms: 60000, jitter_ms: 60000 }, { probability: 1 },
    { host: '*.stripe.com' }, { host: 'localhost:3000' }, { path: ' ' }
  ])('accepts %o', (over) => {
    expect(validateProxyRule(input(over))).toEqual({})
  })

  it('the answer is checked and kept only when the rule answers', () => {
    const bad = input({ action: 'reset', status: Number.NaN, headers: { 'a b': '1' }, template: true, seed: Number.NaN })
    expect(validateProxyRule(bad)).toEqual({})
    expect(cleanProxyRule(bad)).toMatchObject({ status: 0, headers: {}, body: '', template: false, seed: 0 })
  })

  it('cleans what is sent: trimmed, path /* when empty', () => {
    expect(cleanProxyRule(input({ name: ' x ', host: ' API.test ', path: '', status: 429 }))).toMatchObject({
      name: 'x', host: 'api.test', path: '/*', status: 429
    })
  })

  it('a stored drop opens with a valid answer to switch to', () => {
    expect(toInput(rule({ action: 'reset', status: 0 })).status).toBe(503)
    expect(toInput(rule({ status: 201 })).status).toBe(201)
  })
})

describe('proxy rule in words', () => {
  it('what it matches', () => {
    expect(targetText({ host: 'a.test', path: '/*' })).toBe('a.test')
    expect(targetText({ host: 'a.test', path: '/v1/*' })).toBe('a.test/v1/*')
    expect(targetText({ host: '', path: '/*' })).toBe('any request')
    expect(targetText({ host: '', path: '/v1' })).toBe('any host /v1')
  })

  it.each([
    ['respond', 201, '201', 'accept'], ['respond', 429, '429', 'temp'], ['respond', 500, '500', 'perm'],
    ['pass', 0, 'pass', 'accept'], ['reset', 0, 'drop', 'drop'], ['timeout', 0, 'no answer', 'drop']
  ] as const)('%s %d: «%s», %s', (action, status, text, tone) => {
    expect(answerText({ action, status })).toBe(text)
    expect(answerTone({ action, status })).toBe(tone)
  })

  it('delay with its random part, chance and conditions', () => {
    const conditions = [{ in: 'body' as const, name: 'a', op: 'exists' as const }]
    expect(ruleTags(rule({ delay_ms: 800, jitter_ms: 1000, probability: 30, conditions }))).toEqual(['30 %', '1 condition'])
    expect(ruleDelay(rule({ delay_ms: 800, jitter_ms: 1000 }))).toBe('800 ms – 1.8 s')
    expect(ruleDelay(rule({ delay_ms: 3000 }))).toBe('3 s')
    expect(ruleTags(rule())).toEqual([])
  })
})
