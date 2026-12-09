import {useFormats} from "@/shared/lib/formats";
import type {StatBoardCost} from "../../types";
import {profileTraits, type ProfileMetric, type ProfileTraits} from "../profile-traits";

const { formatDuration, formatFileSize } = useFormats()

type StatItem = { title: string, value: string, percent?: number }

const BOARDS: Record<ProfileMetric, (cost: StatBoardCost) => StatItem> = {
  cpu: (cost) => ({ title: 'CPU time', value: formatDuration(cost.cpu || 0) || '—', percent: cost?.p_cpu }),
  wt: (cost) => ({ title: 'Wall time', value: formatDuration(cost.wt || 0) || '—', percent: cost?.p_wt }),
  mu: (cost) => ({ title: 'Memory usage', value: formatFileSize(cost.mu || 0, 3) || '—', percent: cost?.p_mu }),
  pmu: (cost) => ({ title: 'Peak memory usage', value: formatFileSize(cost.pmu || 0, 3) || '—', percent: cost?.p_pmu }),
}
// The stat board's order, whatever order the profile lists its metrics in.
const ORDER: ProfileMetric[] = ['cpu', 'wt', 'mu', 'pmu']

// #421: the count, named by what it counts, then only the measured boards.
export const calcStatItems = (cost: StatBoardCost, traits: ProfileTraits = profileTraits({})): StatItem[] => [
  { title: traits.countLabel, value: cost.ct ? String(cost.ct) : '0', percent: undefined },
  ...ORDER.filter((m) => traits.metrics.includes(m)).map((m) => BOARDS[m](cost)),
]
