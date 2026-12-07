import { describe, expect, it } from 'vitest'
import { calcStatItems } from '../use-profiler/calc-stat-items'
import { isSampledProfile, isWallTimeMetric, sampledColumns, samplingNote } from './sampled-profile'

// #527: a Sentry SDK profile is sampled every ~10 ms: wall time only, no CPU or memory.
describe('sampled profile', () => {
  it('is told by the payload', () => {
    expect(isSampledProfile({ sampled: true })).toBe(true)
    expect(isSampledProfile({ sampled: 'yes' })).toBe(false)
    expect(isSampledProfile({})).toBe(false)
    expect(isSampledProfile(null)).toBe(false)
  })

  it('keeps wall time and samples, not CPU or memory', () => {
    expect(['wt', 'excl_wt', 'p_wt', 'ct', 'excl_ct', 'function'].every(isWallTimeMetric)).toBe(true)
    expect(['cpu', 'excl_cpu', 'p_mu', 'mu', 'pmu', 'excl_pmu', 'd_mu'].some(isWallTimeMetric)).toBe(false)
  })

  it('drops CPU and memory columns of the top functions and names calls samples', () => {
    const col = (key: string, label: string, values: string[]) => ({
      key, label, description: '', sortable: true, values: values.map((v) => ({ key: v as never, format: 'ms' })),
    })
    const out = sampledColumns([
      col('function', 'Function', []),
      col('ct', 'Calls', ['ct']),
      col('excl_wt', 'Excl. wall time', ['excl_wt', 'p_wt']),
      col('excl_cpu', 'Excl. CPU', ['excl_cpu']),
      col('excl_mu', 'Excl. memory', ['excl_mu', 'p_mu']),
    ])
    expect(out.map((c) => c.label)).toEqual(['Function', 'Samples', 'Excl. wall time'])
  })

  it('shows samples and wall time on the stat board', () => {
    const items = calcStatItems({ ct: 120, wt: 1_212_000, cpu: 0, mu: 0, pmu: 0, p_wt: 50 }, true)
    expect(items.map((i) => i.title)).toEqual(['Samples', 'Wall time'])
    expect(calcStatItems({ ct: 1, wt: 1, cpu: 1, mu: 1, pmu: 1 }).map((i) => i.title)).toHaveLength(5)
  })

  it('says how it was sampled', () => {
    expect(samplingNote({ samples: 120, period_ns: 10_100_000 })).toBe('120 samples, one every 10.1 ms')
    expect(samplingNote({ samples: 1, period_ns: 10_000_000 })).toBe('1 sample, one every 10 ms')
    expect(samplingNote({})).toBe('')
  })
})
