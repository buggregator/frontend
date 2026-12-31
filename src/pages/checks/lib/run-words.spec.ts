import { describe, expect, it } from 'vitest'
import { LAST_RUN, lintRun, testRun } from '../mocks/runs'
import type { Run } from '../types'
import { changeLine, chartNames, chartTitle, greenLine, longResult, numberText, runFacts, runTone, shortResult, whenText } from './run-words'

const NOW = new Date(LAST_RUN + 4 * 60_000)
const bare = (over: Partial<Run>): Run => ({ event: 'x', stored: true, at: LAST_RUN, title: 'k6 shop: 1 of 3 limits crossed', labels: [], numbers: [], ...over })
const n = (name: string, value: number) => ({ name, value })

describe('the result of a run', () => {
  it.each([
    [testRun(0, { failed: 2 }), 'bad', '2 failed', '2 of 10 tests failed'],
    [testRun(0, { failed: 1, tests: 1 }), 'bad', '1 failed', '1 of 1 test failed'],
    [testRun(0), 'ok', 'All passed', 'All 10 tests passed'],
    [testRun(0, { skipped: 1 }), 'ok', 'Passed', '9 tests passed, 1 skipped'],
    [testRun(0, { tests: 0 }), 'warn', 'No tests ran', 'No tests ran'],
    [testRun(0, { failed: 1200, tests: 2000 }), 'bad', '1,200 failed', '1,200 of 2,000 tests failed'],
    [lintRun(0, 4, 1), 'bad', '4 errors', '4 errors, 1 warning'],
    [lintRun(0, 0, 3), 'warn', '3 warnings', '3 warnings'],
    [lintRun(0), 'ok', 'No problems', 'No problems'],
    [bare({ numbers: [n('problems', 2), n('errors', 0)] }), 'warn', '2 problems', '2 problems'],
    // Neither failed nor errors: the card's own colours and words.
    [bare({ labels: [{ text: 'failed', color: 'red' }] }), 'bad', 'failed', 'k6 shop: 1 of 3 limits crossed'],
    [bare({ labels: [{ text: '71 %', color: 'yellow' }], numbers: [n('percent', 71)] }), 'warn', '71 %', 'k6 shop: 1 of 3 limits crossed'],
    [bare({}), 'none', 'k6 shop: 1 of 3 limits crossed', 'k6 shop: 1 of 3 limits crossed']
  ])('%#: %o', (run, tone, short, long) => {
    expect([runTone(run), shortResult(run), longResult(run)]).toEqual([tone, short, long])
  })

  it('a red label of a linter with no errors does not make it red', () => {
    expect(runTone({ ...lintRun(0, 0, 1), labels: [{ text: '0 error', color: 'red' }] })).toBe('warn')
  })
})

describe('against the runs before', () => {
  const runs = [testRun(0, { failed: 2 }), testRun(1, { failed: 1 }), testRun(2), testRun(3)]

  it('more, fewer, the same, the first', () => {
    expect(changeLine(runs)).toBe('1 more than the run before.')
    expect(changeLine([...runs].reverse(), 1)).toBe('1 fewer than the run before.')
    expect(changeLine(runs, 2)).toBe('Same as the run before.')
    expect(changeLine(runs, 3)).toBe('The first run.')
  })

  it('as many failed, but the rest is not the same', () => {
    expect(changeLine([lintRun(0, 0, 50), lintRun(1, 0, 3)])).toBe('47 more warnings than the run before.')
    expect(changeLine([testRun(0, { tests: 119 }), testRun(1, { tests: 120 })])).toBe('1 fewer test than the run before.')
    expect(changeLine([testRun(0, { tests: 120, skipped: 50 }), testRun(1, { tests: 120 })])).toBe('50 more skipped tests than the run before.')
  })

  it('a run without tests is no green one', () => {
    expect(greenLine([testRun(0, { failed: 2 }), testRun(1, { tests: 0 })], true, NOW)).toBe('No green run yet.')
  })

  it('the last green run, or that there is none among those that are here', () => {
    expect(greenLine(runs, true, NOW)).toBe('Last green run: today 10:13, 2 runs ago.')
    expect(greenLine(runs.slice(1), true, NOW)).toBe('Last green run: today 10:13, the run before.')
    expect(greenLine(runs.slice(0, 2), true, NOW)).toBe('No green run yet.')
    expect(greenLine(runs.slice(0, 2), false, NOW)).toBe('No green run among the last 2.')
  })

  it('how long it is not red', () => {
    expect(greenLine(runs.slice(2), true, NOW)).toBe('Not red for 2 runs.')
    expect(greenLine(runs.slice(2), false, NOW)).toBe('Not red for at least 2 runs.')
    expect(greenLine([testRun(0), testRun(1, { failed: 1 })], true, NOW)).toBe('')
  })

  it('the numbers: what failed first, the time last, each with its change', () => {
    const facts = runFacts(testRun(0, { failed: 2, seconds: 0.953 }), testRun(1, { failed: 3, seconds: 0.941 }))
    expect(facts.map((f) => [f.label, f.value, f.change])).toEqual([
      ['Failed', '2', '−1 since the last run'],
      ['Tests', '10', 'no change'],
      ['Skipped', '0', 'no change'],
      ['Time', '953 ms', '+12 ms since the last run']
    ])
    expect(runFacts(lintRun(0))[0]).toMatchObject({ label: 'Errors', change: 'first run' })
    expect(runFacts(bare({ numbers: [n('p95', 12)] }), bare({}))[0].change).toBe('')
  })
})

it('what the charts draw', () => {
  expect(chartNames(testRun(0))).toEqual(['failed', 'seconds'])
  expect(chartNames(lintRun(0))).toEqual(['errors'])
  expect(chartNames(bare({ numbers: [n('percent', 71)] }))).toEqual(['percent'])
  expect(chartNames(bare({ numbers: [n('requests', 9), n('failed', 0), n('p95', 12)] }))).toEqual(['failed', 'p95'])
  expect(chartTitle('failed', testRun(0))).toBe('Failed tests')
  expect(chartTitle('errors', lintRun(0))).toBe('Errors')
})

// As the ready plugins of the server name their numbers: none has failed or errors.
describe('checks that are red by their label', () => {
  const red = (text: string) => [{ text, color: 'red' as const }]
  const k6 = bare({ labels: red('failed'), numbers: [n('p95', 412.5), n('failed_requests', 3), n('requests', 900), n('limits_crossed', 1)] })
  const trivy = bare({ labels: red('2 critical'), numbers: [n('problems', 5), n('critical', 2), n('high', 3), n('medium', 0), n('low', 0)] })
  const job = bare({ labels: [{ text: 'ok', color: 'green' }], numbers: [n('seconds', 12)] })

  it.each([
    [k6, 'bad', 'failed', ['p95', 'failed_requests']],
    [trivy, 'bad', '2 critical', ['problems', 'critical']],
    [job, 'ok', 'ok', ['seconds']]
  ])('%#', (run, tone, short, charts) => {
    expect([runTone(run), shortResult(run), chartNames(run)]).toEqual([tone, short, charts])
    expect(changeLine([run, run])).toBe('')
  })
})

it('numbers and times in words', () => {
  expect([numberText('percent', 71.4), numberText('tests', 12000), numberText('p95', 12.345), numberText('x', undefined)])
    .toEqual(['71.4 %', '12,000', '12.3 ms', '—'])
  expect(whenText(Date.parse('2026-12-30T20:13:00'), NOW)).toBe('yesterday 20:13')
  expect(whenText(Date.parse('2026-12-22T18:21:00'), NOW)).toBe('22 Dec 18:21')
  expect(whenText(Date.parse('2025-12-22T18:21:00'), NOW)).toBe('22 Dec 2025 18:21')
})
