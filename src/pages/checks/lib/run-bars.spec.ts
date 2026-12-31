import { describe, expect, it } from 'vitest'
import { barTicks, highest, runBars } from './run-bars'

const BOX = { left: 0, right: 100, top: 0, bottom: 50 }

describe('what the axis holds', () => {
  it.each([
    ['nothing far out', [4, 0, 2, 1], 4],
    ['one run with 400 failures', [0, 400, 3, 1, 0], 3],
    ['two of them', [400, 380, 3, 1], 3],
    ['400, then 36, then a few', [400, 36, 3, 1], 3],
    ['the only red run is no outlier', [0, 400, 0], 400],
    // Three of six: that is how the check is, not an accident.
    ['many are high', [400, 390, 380, 2, 1, 1], 400],
    ['none', [0, 0], 0]
  ])('%s', (_, values, top) => {
    expect(highest(values)).toBe(top)
  })

  it('whole numbers have no half on the axis', () => {
    expect(barTicks([1, 0], true)).toEqual([0, 1])
    expect(barTicks([0, 0], true)).toEqual([0, 1])
    expect(barTicks([4, 1], true)).toEqual([0, 2, 4])
    expect(barTicks([0.95, 0.9], false)).toEqual([0, 0.5, 1])
  })
})

describe('the bars', () => {
  it('stand by the order of the runs, a green run is a stub', () => {
    const [a, b] = runBars([4, 0], 4, BOX)
    expect(a).toMatchObject({ y: 0, height: 50, isCut: false, slot: { x: 0, width: 50 } })
    expect(b).toMatchObject({ height: 3, slot: { x: 50, width: 50 } })
  })

  it('a run over the axis is cut at it, a run without the number has no bar', () => {
    const [far, none] = runBars([400, null], 4, BOX)
    expect(far).toMatchObject({ y: 0, height: 50, isCut: true })
    expect(none).toBeNull()
  })

  it('a hundred runs stay inside the box', () => {
    const bars = runBars(Array(100).fill(1), 1, BOX)
    const last = bars[99]!
    expect(last.x + last.width).toBeLessThanOrEqual(100)
  })
})
