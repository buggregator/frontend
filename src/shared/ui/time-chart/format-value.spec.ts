import { describe, expect, it } from 'vitest'
import { formatValue, tickBase, unitWord } from './format-value'

describe('formatValue', () => {
  it.each([
    [233.4, 'ms', '233 ms'],
    [0.25, 's', '250 ms'],
    [1500, 'millisecond', '1.5 s'],
    [0, 'ms', '0 ms'],
    [98_146_713.6, 'By', '93.6 MB'],
    [512, 'byte', '512 B'],
    [12, '%', '12 %'],
    [20, '{request}', '20'],
    [0.00042, '', '0.00042'],
    [12_345, '', '12.3K'],
    [-5, '', '-5']
  ])('%s %s → %s', (value, unit, text) => {
    expect(formatValue(value, unit)).toBe(text)
  })

  it('writes a dash for a missing value', () => {
    expect(formatValue(null, 'ms')).toBe('—')
    expect(formatValue(NaN)).toBe('—')
  })
})

describe('unitWord', () => {
  it('names a counted unit in singular and plural', () => {
    expect(unitWord('{request}', 1)).toBe('request')
    expect(unitWord('{request}', 3)).toBe('requests')
  })

  it('is empty for units the value already carries', () => {
    expect(['ms', 'By', '%', '1', ''].map((u) => unitWord(u))).toEqual(['', '', '', '', ''])
  })
})

it('puts byte ticks on powers of 1024', () => {
  expect(tickBase('By', 5 * 1024 ** 2)).toBe(1024 ** 2)
  expect(tickBase('ms', 5000)).toBe(1)
})
