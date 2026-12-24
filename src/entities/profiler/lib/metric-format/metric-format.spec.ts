import { describe, expect, it } from 'vitest'
import { flameChartUnits, formatChange, formatCost } from './metric-format'

describe('flameChartUnits', () => {
  it('memory bars come in KB, time bars in ms', () => {
    expect(['wt', 'cpu', 'mu', 'pmu'].map(flameChartUnits)).toEqual(['ms', 'ms', ' KB', ' KB'])
  })
})

describe('formatCost', () => {
  it.each([
    ['wt', 242_616, '242.6 ms'],
    ['cpu', 1_231_524, '1.23 s'],
    ['excl_wt', 31, '0.03 ms'],
    ['wt', 0, '0 ms'],
    ['mu', 168_752, '164.8 KB'],
    ['excl_pmu', 552, '552 B'],
    ['pmu', 12 * 1024 * 1024, '12 MB'],
    ['mu', -2048, '−2 KB'],
    ['ct', 4015, '4,015']
  ])('%s %i is «%s»', (key, value, text) => {
    expect(formatCost(key, value)).toBe(text)
  })

  it('writes the sign of a change', () => {
    expect([formatChange('wt', 2200), formatChange('wt', -136_500), formatChange('ct', 0)]).toEqual(['+2.2 ms', '−136.5 ms', '0'])
  })
})
