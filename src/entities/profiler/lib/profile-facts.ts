import type { Fact } from '@/shared/ui'
import type { Profiler, StatBoardCost } from '../types'
import { formatCost } from './metric-format'
import { type ProfileMetric, type ProfileTraits, profileTraits } from './profile-traits'

// The order they are read in, whatever order the profile lists its metrics in.
export const METRIC_LABELS: Record<ProfileMetric, string> = {
  wt: 'Wall time',
  cpu: 'CPU',
  mu: 'Memory',
  pmu: 'Peak memory'
}

/** What a function or a whole profile cost: only what was measured (#421). */
export const costFacts = (cost: StatBoardCost, traits: ProfileTraits, withCount = true): Fact[] => [
  ...(Object.keys(METRIC_LABELS) as ProfileMetric[])
    .filter((metric) => traits.metrics.includes(metric))
    .map((metric) => ({ label: METRIC_LABELS[metric], value: formatCost(metric, cost[metric] || 0) })),
  ...(withCount ? [{ label: traits.countLabel, value: formatCost('ct', cost.ct || 0) }] : [])
]

/** The whole profile. Its count says something only when nothing else was measured or it was sampled. */
export const profileFacts = (payload: Profiler): Fact[] => {
  const traits = profileTraits(payload)
  return costFacts(payload.peaks, traits, traits.sampled || !traits.metrics.length)
}

/** What was profiled: the address, else the name of the app. */
export const profileTitle = ({ tags, app_name }: Pick<Profiler, 'tags' | 'app_name'>): string =>
  String(tags?.url || app_name || 'Profile')
