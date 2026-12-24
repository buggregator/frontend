import { describe, expect, it } from 'vitest'
import { fieldRows, headerOf, sameFields } from './fields'

const FORM = 'application/x-www-form-urlencoded'

describe('headerOf', () => {
  it('finds a header in any case and drops its parameters', () => {
    expect(headerOf({ 'Content-type': ['text/html; charset=utf-8'] }, 'content-type')).toBe('text/html')
    expect(headerOf({ 'content-type': 'text/html' }, 'content-type')).toBe('text/html')
    expect(headerOf(undefined, 'content-type')).toBeNull()
  })
})

describe('fieldRows', () => {
  it('a row for each value of a header; an empty one says so', () => {
    expect(fieldRows({ 'Set-Cookie': ['a=1', 'b=2'], 'X-Empty': [''] })).toEqual([
      { label: 'Set-Cookie', value: 'a=1' },
      { label: 'Set-Cookie', value: 'b=2' },
      { label: 'X-Empty', value: '(empty)' }
    ])
  })
  it('keeps a list of a form or a query as one value', () => {
    expect(fieldRows({ ids: [1, 2], none: [] })).toEqual([{ label: 'ids', value: [1, 2] }, { label: 'none', value: [] }])
  })
})

describe('sameFields', () => {
  it.each([
    ['{"b":2,"a":1}', 'application/json', true],
    ['a=1&b=2', FORM, false],
    ['{"a":1}', 'application/json', false],
    ['{"a":1', 'application/json', false],
    ['', null, false]
  ])('%s as %s: %s', (body, type, same) => {
    expect(sameFields({ a: 1, b: 2 }, body, type)).toBe(same)
  })
  it('reads a form', () => {
    expect(sameFields({ a: '1' }, 'a=1', FORM)).toBe(true)
  })
})
