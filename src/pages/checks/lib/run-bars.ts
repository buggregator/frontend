import { valueTicks } from '@/shared/ui/time-chart/scale'

// Bars by the order of the runs, not by time: people run tests in bursts.

// A run is far out when it is over four times the next highest.
const FAR = 4

/**
 * What the axis has to hold: one run with 400 failures must not flatten the
 * rest, so up to a tenth of the runs (two at least) may go over the edge.
 */
export const highest = (values: number[]): number => {
  const sorted = values.filter((v) => v > 0).sort((a, b) => b - a)
  const mostOut = Math.max(2, Math.floor(values.length / 10))
  let top = 0
  for (let i = 0; i < Math.min(mostOut, sorted.length - 1); i++) {
    if (sorted[i] > FAR * sorted[i + 1]) top = i + 1
  }
  return sorted[top] ?? 0
}

// Whole numbers get no half of a failure on the axis.
export const barTicks = (values: number[], isWhole: boolean): number[] => {
  const top = highest(values)
  if (!top) return isWhole ? [0, 1] : [0]
  return valueTicks(0, top, isWhole && top < 2 ? 1 : 2)
}

export type RunBar = { x: number; y: number; width: number; height: number; isCut: boolean; slot: { x: number; width: number } }
export type BarBox = { left: number; right: number; top: number; bottom: number }

const MAX_BAR = 24
const STUB = 3

/** `null`: the run has no such number, its place stays empty. */
export const runBars = (values: (number | null)[], top: number, box: BarBox): (RunBar | null)[] => {
  const step = (box.right - box.left) / Math.max(1, values.length)
  const width = Math.max(1, Math.min(MAX_BAR, step - (step > 5 ? 2 : step > 2 ? 1 : 0)))
  return values.map((value, i) => {
    if (value === null) return null
    const x = box.left + i * step
    const height = Math.max(STUB, top ? (Math.min(value, top) / top) * (box.bottom - box.top) : 0)
    return { x: x + (step - width) / 2, y: box.bottom - height, width, height, isCut: value > top && top > 0, slot: { x, width: step } }
  })
}
