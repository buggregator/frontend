import { describe, expect, it } from 'vitest'
import { formFields } from '@/shared/lib/form-body'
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
  it('reads a form, with a name that repeats', () => {
    expect(sameFields({ a: '1' }, 'a=1', FORM)).toBe(true)
    expect(sameFields({ ids: ['1', '2'] }, 'ids=1&ids=2', FORM)).toBe(true)
  })
  it('the order of names does not matter inside an object, that of a list does', () => {
    const post = { a: { x: 1, y: [{ p: 1, q: null }, 2] } }
    expect(sameFields(post, '{"a":{"y":[{"q":null,"p":1},2],"x":1}}', null)).toBe(true)
    expect(sameFields(post, '{"a":{"y":[2,{"q":null,"p":1}],"x":1}}', null)).toBe(false)
  })
})

describe('formFields', () => {
  it('keeps every value of a name', () => {
    expect(fieldRows(formFields('ids=1&b=3&ids=2'))).toEqual([
      { label: 'ids', value: '1' },
      { label: 'ids', value: '2' },
      { label: 'b', value: '3' }
    ])
  })
})
