import {useFormats} from "@/shared/lib/formats";
import type {StatBoardCost} from "../../types";

const { formatDuration, formatFileSize } = useFormats()

// A sampled profile (#527) has samples and wall time only.
export const calcStatItems = (cost: StatBoardCost, sampled = false): Array<{ title: string, value: string, percent?: number }> => {
  if (sampled) {
    return [
      { title: 'Samples', value: cost.ct ? String(cost.ct) : '0', percent: undefined },
      { title: 'Wall time', value: formatDuration(cost.wt || 0) || '—', percent: cost?.p_wt },
    ]
  }

  return [
    {
      title: 'Calls',
      value: cost.ct ? String(cost.ct) : "0",
      percent: undefined
    },
    {
      title: 'CPU time',
      value: formatDuration(cost.cpu || 0) || '—',
      percent: cost?.p_cpu
    },
    {
      title: 'Wall time',
      value: formatDuration(cost.wt || 0) || '—',
      percent: cost?.p_wt
    },
    {
      title: 'Memory usage',
      value: formatFileSize(cost.mu || 0, 3) || '—',
      percent: cost?.p_mu
    },
    {
      title: 'Peak memory usage',
      value: formatFileSize(cost.pmu || 0, 3) || '—',
      percent: cost?.p_pmu
    }
  ]
}
