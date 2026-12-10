import { describe, expect, it } from 'vitest'
import { calcStatItems } from '../use-profiler/calc-stat-items'
import { measuredColumns, openingMetric, profileNote, profileTraits, samplingNote } from './profile-traits'

const col = (key: string, label: string, values: string[]) => ({
  key, label, description: '', sortable: true, values: values.map((v) => ({ key: v as never, format: 'ms' })),
})
const schema = [
  col('function', 'Function', []),
  col('ct', 'Calls', ['ct']),
  col('excl_wt', 'Excl. wall time', ['excl_wt', 'p_wt']),
  col('excl_cpu', 'Excl. CPU', ['excl_cpu']),
  col('excl_mu', 'Excl. memory', ['excl_mu', 'p_mu']),
  col('excl_pmu', 'Excl. peak memory', ['excl_pmu']),
]
const xhprofPeaks = { ct: 10, wt: 100, cpu: 90, mu: 2048, pmu: 4096 }

// #421: what a profile measures and where it came from, told by the payload.
describe('profile traits', () => {
  it('a payload without the new fields looks as today: XHProf, all four metrics, calls', () => {
    const t = profileTraits({ peaks: xhprofPeaks })
    expect(t).toEqual({ sampled: false, metrics: ['wt', 'cpu', 'mu', 'pmu'], countLabel: 'Calls', source: '', filename: '' })
    expect(calcStatItems(xhprofPeaks, t).map((i) => i.title)).toEqual([
      'Calls', 'CPU time', 'Wall time', 'Memory usage', 'Peak memory usage',
    ])
    expect(measuredColumns(schema, t)).toEqual(schema)
  })

  it('takes the measured metrics from `metrics`, in its order, ignoring unknown ones', () => {
    expect(profileTraits({ metrics: ['cpu', 'wt', 'bogus', 'cpu'], peaks: xhprofPeaks }).metrics).toEqual(['cpu', 'wt'])
  })

  it('without `metrics`, from the non-zero peaks', () => {
    expect(profileTraits({ peaks: { ct: 5, wt: 0, cpu: 0, mu: 512, pmu: 0 } }).metrics).toEqual(['mu'])
  })

  it('all peaks zero: all four (nothing to go by); sampled: wall time', () => {
    expect(profileTraits({ peaks: { ct: 0, wt: 0, cpu: 0, mu: 0, pmu: 0 } }).metrics).toEqual(['wt', 'cpu', 'mu', 'pmu'])
    expect(profileTraits({ sampled: true }).metrics).toEqual(['wt'])
  })

  it('the 1.46.0 Sentry case keeps working: sampled, wall time only, source sentry', () => {
    const t = profileTraits({ source: 'sentry', sampled: true, peaks: { ct: 120, wt: 1_212_000, cpu: 0, mu: 0, pmu: 0 } })
    expect(t).toMatchObject({ sampled: true, metrics: ['wt'], countLabel: 'Samples', source: 'Sentry' })
    expect(calcStatItems({ ct: 120, wt: 1_212_000, cpu: 0, mu: 0, pmu: 0, p_wt: 50 }, t).map((i) => i.title)).toEqual(['Samples', 'Wall time'])
    expect(measuredColumns(schema, t).map((c) => c.label)).toEqual(['Function', 'Samples', 'Excl. wall time'])
  })

  it('`sampled` alone is not Sentry: the source comes from `source`, else the format in `type`', () => {
    expect(profileTraits({ sampled: true }).source).toBe('')
    expect(profileTraits({ sampled: true, type: 'Speedscope' }).source).toBe('Speedscope')
    expect(profileTraits({ type: 'Phpspy' }).source).toBe('phpspy')
    expect(profileTraits({ type: 'Pprof' }).source).toBe('pprof')
    expect(profileTraits({ source: 'my-agent', type: 'SPX' }).source).toBe('my-agent')
    expect(profileTraits({ type: 'XHProf', filename: 'app.xhprof' }).filename).toBe('app.xhprof')
  })

  it('names what `ct` counts', () => {
    expect(profileTraits({ count_type: 'alloc_objects' }).countLabel).toBe('Alloc objects')
    expect(profileTraits({ count_type: 'samples' }).countLabel).toBe('Samples')
    expect(profileTraits({ count_type: 'calls', sampled: true }).countLabel).toBe('Calls')
  })

  it('memory only: the stat board and the top functions show memory', () => {
    const t = profileTraits({ type: 'Pprof', metrics: ['mu'], count_type: 'alloc_objects' })
    expect(calcStatItems({ ct: 7, wt: 0, cpu: 0, mu: 1024, pmu: 0 }, t).map((i) => i.title)).toEqual(['Alloc objects', 'Memory usage'])
    expect(measuredColumns(schema, t).map((c) => c.label)).toEqual(['Function', 'Alloc objects', 'Excl. memory'])
  })

  it('says how it was sampled', () => {
    expect(samplingNote({ samples: 120, period_ns: 10_100_000 })).toBe('120 samples, one every 10.1 ms')
    expect(samplingNote({ samples: 1, period_ns: 10_000_000 })).toBe('1 sample, one every 10 ms')
    expect(samplingNote({ samples: 40 })).toBe('40 samples')
    expect(samplingNote({})).toBe('')
  })

  it('the page note: who sampled it, what it measures, the file', () => {
    const note = (p: Record<string, unknown>) => profileNote(profileTraits(p), p)
    expect(note({ source: 'sentry', sampled: true, samples: 120, period_ns: 10_000_000, peaks: { wt: 5 } }))
      .toEqual({ lead: 'Sampled by Sentry', details: ['wall time only', '120 samples, one every 10 ms'] })
    expect(note({ sampled: true, type: 'Phpspy', metrics: ['wt'] }))
      .toEqual({ lead: 'Sampled profile', details: ['phpspy', 'wall time only'] })
    expect(note({ type: 'XHProf', filename: 'app.xhprof', peaks: xhprofPeaks }))
      .toEqual({ lead: 'XHProf', details: ['file app.xhprof'] })
    expect(note({ type: 'Pprof', metrics: ['cpu', 'wt'] }))
      .toEqual({ lead: 'pprof', details: ['CPU and wall time only'] })
    expect(note({ peaks: xhprofPeaks })).toBeNull()
  })

  // frontend#429: `metrics: []` sent as an empty list: the profile measures only its counts.
  describe('counts only (`metrics: []`)', () => {
    const zeroPeaks = { ct: 40, wt: 0, cpu: 0, mu: 0, pmu: 0 }

    it('a sampled profile measures nothing but samples: no wall time board or column, views open on the count', () => {
      const p: Record<string, unknown> = { sampled: true, type: 'Phpspy', metrics: [], samples: 40, peaks: zeroPeaks }
      const t = profileTraits(p)
      expect(t.metrics).toEqual([])
      expect(openingMetric(t)).toBe('ct')
      expect(calcStatItems(zeroPeaks, t).map((i) => i.title)).toEqual(['Samples'])
      expect(measuredColumns(schema, t).map((c) => c.label)).toEqual(['Function', 'Samples'])
      expect(profileNote(t, p)).toEqual({ lead: 'Sampled profile', details: ['phpspy', '40 samples'] })
    })

    it('a pprof object count is not four zero metrics: only the count, named by count_type', () => {
      const p: Record<string, unknown> = { type: 'Pprof', metrics: [], count_type: 'inuse_objects', peaks: zeroPeaks }
      const t = profileTraits(p)
      expect(t.metrics).toEqual([])
      expect(calcStatItems(zeroPeaks, t).map((i) => i.title)).toEqual(['Inuse objects'])
      expect(measuredColumns(schema, t).map((c) => c.label)).toEqual(['Function', 'Inuse objects'])
      expect(profileNote(t, p)).toEqual({ lead: 'pprof', details: [] })
    })

    it('a missing `metrics` keeps the fallback; a list of only unknown names too', () => {
      expect(profileTraits({ sampled: true, peaks: zeroPeaks }).metrics).toEqual(['wt'])
      expect(profileTraits({ peaks: zeroPeaks }).metrics).toEqual(['wt', 'cpu', 'mu', 'pmu'])
      expect(profileTraits({ metrics: ['bogus'], peaks: zeroPeaks }).metrics).toEqual(['wt', 'cpu', 'mu', 'pmu'])
    })

    it('views open on the first measured metric when there is one', () => {
      expect(openingMetric(profileTraits({ metrics: ['mu', 'wt'] }))).toBe('mu')
    })
  })
})
