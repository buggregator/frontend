import { describe, expect, it } from 'vitest'
import { axisTicks, stepAt, timeTicks, valueRange, valueTicks } from './scale'
import { bandPath, barRects, linePath, lonePoints, stepPath } from './shapes'
import type { TimeChartData } from './types'

const chart = (patch: Partial<TimeChartData> = {}): TimeChartData => ({
  kind: 'line',
  from: 0,
  step: 10,
  steps: 5,
  partial: false,
  unit: '',
  fromZero: true,
  series: [],
  restarts: [],
  ...patch
})
const line = (points: (number | null)[], key = 'a') => ({ key, label: key, color: 'red', points })
// One pixel per second; values grow up from 100.
const scale = { x: (t: number) => t, y: (v: number) => 100 - v }

describe('value axis', () => {
  it('uses round ticks that cover the values', () => {
    expect(valueTicks(0, 87, 5)).toEqual([0, 20, 40, 60, 80, 100])
    expect(valueTicks(0, 0.3, 3)).toEqual([0, 0.1, 0.2, 0.3])
  })

  it('has a height for equal values, zeros and no values', () => {
    expect(axisTicks(chart({ series: [line([0, 0])] }), 2).length).toBeGreaterThan(1)
    expect(axisTicks(chart({ series: [line([7, 7])], fromZero: false }), 2).length).toBeGreaterThan(1)
    expect(axisTicks(chart(), 2)).toEqual([0, 1])
  })

  it('counts a step of stacked bars as their sum and leaves gaps out', () => {
    const series = [line([1, null, 3]), line([10, null, null], 'b')]
    expect(valueRange(chart({ kind: 'bar', steps: 3, series }))).toEqual({ low: 3, high: 11 })
  })

  it('starts a plain gauge below its lowest value, not at zero', () => {
    const ticks = axisTicks(chart({ fromZero: false, series: [line([92, 98])] }), 2)
    expect(ticks[0]).toBeGreaterThan(80)
    expect(ticks[0]).toBeLessThanOrEqual(92)
  })
})

describe('time axis', () => {
  it('keeps the labels apart and inside the domain', () => {
    const { gap, ticks } = timeTicks({ from: 1_800_000_000, to: 1_800_003_600 }, 300)
    expect(gap).toBe(900)
    expect(ticks.length).toBeGreaterThan(2)
    expect(ticks.every((t) => t >= 1_800_000_000 && t <= 1_800_003_600)).toBe(true)
  })

  it('has no ticks for an empty domain', () => {
    expect(timeTicks({ from: 5, to: 5 }, 300).ticks).toEqual([])
  })

  it('finds the step of a time', () => {
    expect(stepAt(chart(), 0)).toBe(0)
    expect(stepAt(chart(), 49)).toBe(4)
    expect(stepAt(chart(), 50)).toBe(-1)
    expect(stepAt(chart(), -1)).toBe(-1)
  })
})

describe('shapes', () => {
  it('breaks a line at a gap instead of drawing a zero', () => {
    const points = [1, 2, null, 4, 5]
    expect(linePath(chart(), points, scale)).toBe('M5,99L15,98M35,96L45,95')
  })

  it('draws a value without neighbours as a dot', () => {
    expect(lonePoints(chart(), [null, 2, null, 4, 5], scale)).toEqual([{ cx: 15, cy: 98 }])
  })

  it('holds each value of a step line for its whole step', () => {
    expect(stepPath(chart(), [1, 3, null, 2], scale)).toBe('M0,99H10V97H20M30,98H40')
  })

  it('breaks the band at a gap', () => {
    const band = { low: [1, 1, null, 1, 1], high: [3, 3, null, 3, 3] }
    expect(bandPath(chart({ band }), scale).match(/M/g)).toHaveLength(2)
  })

  it('stacks bars, skips gaps and marks the step still filling', () => {
    const series = [line([20, null, 20, 20, 20]), line([10, null, 10, 10, 10], 'b')]
    const bars = barRects(chart({ kind: 'bar', partial: true, series }), scale)
    expect(bars).toHaveLength(8)
    expect(bars[0]).toMatchObject({ y: 80, height: 20, partial: false })
    expect(bars[1]).toMatchObject({ y: 70, partial: false })
    expect(bars.filter((b) => b.partial).map((b) => b.key)).toEqual(['a-4', 'b-4'])
  })

  it('keeps one error among a thousand requests visible', () => {
    const [bar] = barRects(chart({ kind: 'bar', series: [line([0.001])] }), scale)
    expect(bar.height).toBe(1.5)
  })
})
