import { describe, expect, it } from 'vitest'
import { metricChart, metricItem } from '../mocks'
import { defaultChoice } from './chart-choice'
import { toChartData } from './chart-data'
import { facts, headline, lineStats } from './chart-summary'

const counter = (increase: (number | null)[], patch = {}) =>
  metricChart({ steps: increase.length, series: [{ label: '', other: false, increase }], ...patch })

describe('headline', () => {
  it('speaks of the last full step, not of the one still filling', () => {
    expect(headline(metricItem(), counter([4, 20, 1], { partial: true }))).toEqual({
      value: '20',
      caption: 'requests in the last minute'
    })
  })

  it('uses the filling step when it is the only one with a value', () => {
    expect(headline(metricItem(), counter([null, 1], { partial: true })).value).toBe('1')
  })

  it('says when an old value came', () => {
    const { caption } = headline(metricItem(), counter([7, null, null, null, null, null]))
    expect(caption).toMatch(/^requests .*\d\d:\d\d – \d\d:\d\d$/)
  })

  it('marks an estimated percentile', () => {
    const item = metricItem({ type: 'distribution', unit: 'ms' })
    const chart = metricChart({ steps: 1, series: [{ label: '', other: false, p95: [233] }] })
    expect(headline(item, chart)).toEqual({ value: '≈ 233 ms', caption: 'p95, last minute' })
  })

  it('has a dash without values', () => {
    expect(headline(metricItem(), counter([null, null])).value).toBe('—')
  })
})

describe('facts', () => {
  it('counts only the steps something came in for the average', () => {
    const values = facts(metricItem(), counter([10, null, null, 20])).map((f) => f.value)
    expect(values).toEqual(['30', '15'])
  })
})

describe('lineStats', () => {
  it('leaves the filling bar out', () => {
    const item = metricItem()
    const data = toChartData(item, counter([4, 6, 1], { partial: true }), defaultChoice(item))
    expect(lineStats(data.series[0], data)).toMatchObject({
      last: '6',
      average: '5',
      lowest: '4',
      highest: '6'
    })
  })
})
