import { describe, expect, it } from 'vitest'
import { flameChartUnits, signedDelta } from './metric-format'

describe('flameChartUnits', () => {
  it('memory metrics read in KB, time metrics in ms', () => {
    expect(flameChartUnits('mu')).toBe(' KB')
    expect(flameChartUnits('pmu')).toBe(' KB')
    expect(flameChartUnits('wt')).toBe('ms')
    expect(flameChartUnits('cpu')).toBe('ms')
  })
})

describe('signedDelta', () => {
  const ms = (n: number) => `${n} ms`

  it('a drop keeps its minus sign', () => {
    expect(signedDelta(-260.6, ms)).toBe('−260.6 ms')
  })

  it('a rise gets a plus sign', () => {
    expect(signedDelta(12, ms)).toBe('+12 ms')
  })

  it('no change, no delta', () => {
    expect(signedDelta(0, ms)).toBeNull()
  })

  it('the amount is formatted without its sign', () => {
    const seen: number[] = []
    signedDelta(-5, (n) => (seen.push(n), String(n)))
    expect(seen).toEqual([5])
  })
})
