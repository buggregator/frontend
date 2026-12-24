import type { XdebugTraceCall, XdebugTraceSummary } from '../types'

// From this part of the whole on, one function explains the time.
const HALF = 0.5
const MAIN = '{main}'

/** The function where most of the time went, its own code only. Null: the time is spread. */
export const longestWait = (summary: XdebugTraceSummary | null) => {
  if (!summary?.top.length || summary.duration <= 0) return null
  const { func, self, count } = summary.top.reduce((a, b) => (b.self > a.self ? b : a))
  const part = self / summary.duration
  return part < HALF || func === MAIN ? null : { func, count, percent: Math.min(100, Math.round(part * 100)) }
}

/** On the way to where the time went. The script itself always is, so it is not marked. */
export const isHeavy = ({ level, incl }: Pick<XdebugTraceCall, 'level' | 'incl'>, duration: number) =>
  level > 1 && duration > 0 && incl >= duration * HALF
