import { describe, expect, it } from 'vitest'
import { createArgsEditor } from './args-editor'
import { hasLongNumber, hiddenError, isSameArgs } from './kept-args'

describe('the arguments of a kept call', () => {
  it('are the same in another order, and not with one more or less', () => {
    expect(isSameArgs({ a: 1, b: [2] }, { b: [2], a: 1 })).toBe(true)
    expect(isSameArgs({ a: 1 }, { a: 1, b: 2 })).toBe(false)
    expect(isSameArgs({ a: undefined }, { b: 1 })).toBe(false)
    expect(isSameArgs({ a: '1' }, { a: 1 })).toBe(false)
  })
  it('a number the browser may have changed is found at any depth', () => {
    expect(hasLongNumber({ ids: [{ id: 2 ** 53 }] })).toBe(true)
    expect(hasLongNumber({ ids: [1, 2.5, -3, null, '9007199254740993'] })).toBe(false)
    expect(hasLongNumber({ a: Number('1e400') })).toBe(true)
  })
  it('a long fraction is found by the text as it was sent, until it is replaced', () => {
    const start = '{"price": 0.12345678901234567891, "n": 1.50'
    expect(hasLongNumber({ price: Number('0.12345678901234567891') }, start)).toBe(true)
    expect(hasLongNumber({ price: 0.12, n: 1.5 }, start)).toBe(false)
  })
})

describe('the editor of a kept call', () => {
  const schema = { type: 'object', properties: { user: { type: 'string' }, auth: { type: 'object' } } }
  const edit = (start: Record<string, unknown>, given: unknown = schema) =>
    createArgsEditor(() => given, { start, check: hiddenError })

  it('a hidden value is marked from the start and not sent until it is written', () => {
    const editor = edit({ user: '***', auth: { token: '***' } })
    expect(editor.fields.map(({ error }) => !!error)).toEqual([true, true])
    expect(editor.read()).toBeNull()
    editor.type(editor.fields[0], 'anna')
    editor.type(editor.fields[1], '{"token": "real"}')
    expect(editor.read()).toEqual({ user: 'anna', auth: { token: 'real' } })
  })
  it('a hidden value no field shows is written as JSON, and there is no way back until it is', () => {
    const editor = edit({ user: 'anna', extra: '***' })
    expect(editor.state.mode).toBe('json')
    expect(editor.jsonError).toContain('Hidden before saving')
    expect(editor.read()).toBeNull()
    expect(editor.switchTo('form')).toBe(false)
    editor.setJson('{"user": "anna", "extra": "real"}')
    expect(editor.switchTo('form')).toBe(true)
    expect(editor.read()).toEqual({ user: 'anna', extra: 'real' })
  })
  it('without a schema they stand as JSON', () => {
    expect(JSON.parse(edit({ id: 7 }, null).state.json)).toEqual({ id: 7 })
  })
})
