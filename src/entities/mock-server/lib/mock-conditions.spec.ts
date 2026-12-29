import { describe, expect, it } from 'vitest'
import type { MockCondition } from '../types'
import {
  MAX_CONDITIONS,
  conditionsCountText,
  conditionText,
  emptyCondition,
  formConditions,
  needsValue,
  validateConditions,
} from './mock-conditions'

const header = (over: Partial<MockCondition> = {}): MockCondition => ({
  in: 'header',
  name: 'Authorization',
  op: 'equals',
  value: 'Bearer good',
  ...over,
})

describe('needsValue', () => {
  it('asks a value only for comparisons', () => {
    expect(needsValue('equals')).toBe(true)
    expect(needsValue('not_equals')).toBe(true)
    expect(needsValue('exists')).toBe(false)
    expect(needsValue('not_exists')).toBe(false)
  })
})

describe('emptyCondition', () => {
  it('starts as a header equality', () => {
    expect(emptyCondition()).toEqual({ in: 'header', name: '', op: 'equals', value: '' })
  })
})

describe('validateConditions', () => {
  it('passes valid header and body conditions', () => {
    expect(
      validateConditions([
        header(),
        { in: 'body', name: 'card.token', op: 'not_equals', value: 'tok_ok' },
        { in: 'body', name: '$.items[0].sku', op: 'exists' },
        { in: 'body', name: 'items.*.sku', op: 'equals', value: '' },
      ]),
    ).toEqual({})
  })

  it('takes the name of a form field as it is sent, brackets and all', () => {
    const names = ['email', 'metadata[order_id]', 'expand[0]', 'a..b', 'items[]', 'full name']
    expect(validateConditions(names.map((name) => ({ in: 'form', name, op: 'exists' })))).toEqual({})
    expect(validateConditions([{ in: 'form', name: ' ', op: 'exists' }])).toEqual({ 'conditions.0': 'Name is required.' })
  })

  it('keys each error by the condition index', () => {
    const errors = validateConditions([header(), header({ name: '  ' }), header({ name: 'X Bad:' })])
    expect(errors).toEqual({
      'conditions.1': 'Name is required.',
      'conditions.2': 'Header names cannot contain spaces or “:”.',
    })
  })

  it('rejects a broken body path', () => {
    expect(validateConditions([{ in: 'body', name: 'card..token', op: 'exists' }])).toEqual({
      'conditions.0': 'Use a field path like card.token, items.0.id or items.*.id.',
    })
    expect(validateConditions([{ in: 'body', name: '$', op: 'exists' }])['conditions.0']).toBeDefined()
  })

  it('limits the value to 4 KB, except where no value is used', () => {
    const big = 'x'.repeat(4097)
    expect(validateConditions([header({ value: big })])['conditions.0']).toBe('Value must be at most 4 KB.')
    expect(validateConditions([header({ op: 'exists', value: big })])).toEqual({})
  })

  it('allows at most 20 conditions', () => {
    const list = Array.from({ length: MAX_CONDITIONS + 1 }, () => header())
    expect(validateConditions(list)).toEqual({ conditions: 'A rule can have at most 20 conditions.' })
  })
})

describe('conditionText', () => {
  it('reads like the rule', () => {
    expect(conditionText(header())).toBe('header Authorization = Bearer good')
    expect(conditionText({ in: 'body', name: 'card.token', op: 'not_equals', value: 'x' })).toBe(
      'body card.token ≠ x',
    )
    expect(conditionText({ in: 'body', name: 'id', op: 'not_exists', value: 'stale' })).toBe(
      'body id is missing',
    )
    expect(conditionText({ in: 'form', name: 'metadata[order_id]', op: 'equals', value: '1001' })).toBe(
      'form metadata[order_id] = 1001',
    )
  })
})

describe('conditionsCountText', () => {
  it('counts conditions', () => {
    expect(conditionsCountText(0)).toBe('')
    expect(conditionsCountText(1)).toBe('+1 condition')
    expect(conditionsCountText(3)).toBe('+3 conditions')
  })
})

describe('formConditions', () => {
  const FORM = { 'Content-Type': ['application/x-www-form-urlencoded; charset=utf-8'] }
  const request = (body: string, over = {}) => ({ method: 'POST', uri: 'mock/v1/customers', headers: FORM, body, query: {}, ...over })
  const pairs = (body: string, over = {}) => formConditions(request(body, over)).map((c) => [c.name, c.value ?? c.op])

  it('gives a condition for each field, names and values decoded', () => {
    expect(formConditions(request('name=Jane+Doe&email=jane.doe%40example.com&metadata%5Border_id%5D=1001'))).toEqual([
      { in: 'form', name: 'name', op: 'equals', value: 'Jane Doe' },
      { in: 'form', name: 'email', op: 'equals', value: 'jane.doe@example.com' },
      { in: 'form', name: 'metadata[order_id]', op: 'equals', value: '1001' },
    ])
  })

  it('has one for each value of a repeated name, the same value once', () => {
    expect(pairs('tag=a&tag=b&tag=a')).toEqual([['tag', 'a'], ['tag', 'b']])
  })

  it('reads the header in any case, and only a form', () => {
    expect(pairs('a=1', { headers: { 'content-type': ['Application/X-WWW-Form-Urlencoded'] } })).toEqual([['a', '1']])
    expect(pairs('a=1', { headers: { 'Content-Type': ['application/json'] } })).toEqual([])
    expect(pairs('')).toEqual([])
  })

  it('without a Content-Type takes a body that looks like a form', () => {
    expect(pairs('metadata[id]=1&b=2', { headers: {} })).toEqual([['metadata[id]', '1'], ['b', '2']])
    expect(pairs('{"a":"b=c"}', { headers: {} })).toEqual([])
    expect(pairs('<a href="x=1">', { headers: {} })).toEqual([])
  })

  it('leaves out the last field of a cut body', () => {
    expect(pairs('a=1&b=lon', { body_truncated: true })).toEqual([['a', '1']])
    expect(pairs('a=lon', { body_truncated: true })).toEqual([])
    // the proxy says it in the body itself
    expect(pairs('a=1&city=Lo\n[truncated]')).toEqual([['a', '1']])
  })

  it.each([
    ['a raw «;»', 'email=a&note=a;b', [['email', 'a']]],
    ['a lone «%»', 'email=a&discount=100%', [['email', 'a']]],
    ['bytes that are no UTF-8', 'email=a&name=Ren%E9', [['email', 'a']]],
    ['a leading «?»', '?a=1', [['?a', '1']]],
  ])('offers only what the server reads the same: %s', (_, body, read) => {
    expect(pairs(body)).toEqual(read)
  })

  it('offers nothing of «a=1;b=2» without a Content-Type', () => {
    expect(pairs('a=1;b=2', { headers: {} })).toEqual([])
  })

  it('two long values of one name are one «is present»', () => {
    expect(pairs(`a=${'x'.repeat(4097)}&a=${'y'.repeat(4097)}`)).toEqual([['a', 'exists']])
  })

  it('asks only for presence when the value is too long, and skips a name no rule can hold', () => {
    expect(pairs(`a=${'x'.repeat(4097)}&${'n'.repeat(513)}=1&=2&+b=3`)).toEqual([['a', 'exists']])
  })
})
