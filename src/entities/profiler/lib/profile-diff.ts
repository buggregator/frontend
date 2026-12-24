import type { ProfilerComparisonFunction, StatBoardCost } from '../types'

// Two profiles, function by function: what each one cost by itself.

export type DiffMetric = 'wt' | 'mu' | 'ct'

export type FunctionDiff = {
  name: string
  before: number
  after: number
  delta: number
  calls: [number, number]
  isChanged: boolean
}

// Two runs of the same code never take the same time: less than this part of
// the whole is no change.
const NOISE = 0.005

const FIELD: Record<DiffMetric, string> = { wt: 'excl_wt', mu: 'excl_mu', ct: 'ct' }

/** The biggest change first. */
export const diffFunctions = (
  functions: ProfilerComparisonFunction[],
  metric: DiffMetric,
  totals: (Partial<StatBoardCost> | undefined)[]
): FunctionDiff[] => {
  const whole = Math.max(0, ...totals.map((t) => Number(t?.[metric]) || 0))
  const least = metric === 'ct' ? 0 : whole * NOISE
  const field = FIELD[metric]
  return functions
    .map((fn) => {
      const [before, after] = [Number(fn[`base_${field}`]) || 0, Number(fn[`compare_${field}`]) || 0]
      const delta = after - before
      return {
        name: fn.function,
        before,
        after,
        delta,
        calls: [Number(fn.base_ct) || 0, Number(fn.compare_ct) || 0] as [number, number],
        isChanged: Math.abs(delta) > least
      }
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
}

/** «−59%», «+3.2%», «new»: how much more the second one is. */
export const changePercent = (before: number, after: number): string => {
  if (!before) return after ? 'new' : ''
  const percent = ((after - before) / before) * 100
  if (Math.abs(percent) < 0.1) return ''
  const abs = Math.abs(percent)
  return `${percent < 0 ? '−' : '+'}${abs < 10 ? Math.round(abs * 10) / 10 : Math.round(abs)}%`
}
