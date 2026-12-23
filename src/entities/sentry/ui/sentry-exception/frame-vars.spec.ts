import { describe, expect, it } from 'vitest'
import { findVars, formatVarValue } from './frame-vars'

describe('findVars', () => {
  it('finds names with and without $, the longest first', () => {
    const { marks, values } = findVars('$items = $item;', { item: 1, $items: [2] })
    expect(marks).toEqual([{ start: 0, end: 6 }, { start: 9, end: 14 }])
    expect(values).toEqual(['[\n  2\n]', '1'])
  })

  it('keeps a null value, and finds nothing without vars', () => {
    expect(findVars('$a', { a: null }).values).toEqual(['null'])
    expect(findVars('$a', undefined).marks).toEqual([])
    expect(findVars('$a', {}).marks).toEqual([])
  })
})

describe('formatVarValue', () => {
  it('cuts long text and long JSON', () => {
    expect(formatVarValue('x'.repeat(301))).toBe(`${'x'.repeat(300)}…`)
    expect(formatVarValue(['x'.repeat(600)])).toHaveLength(501)
    expect(formatVarValue(undefined)).toBe('undefined')
  })
})
