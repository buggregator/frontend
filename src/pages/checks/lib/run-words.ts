import { labelTone } from '@/entities/plugin'
import { clock } from '@/shared/lib/formats/clock'
import { countOf, numberText as groupedNumber, wordOf } from '@/shared/lib/formats/count-text'
import { daysBetween, formatDate } from '@/shared/lib/formats/date-time'
import { formatNumber, formatValue } from '@/shared/ui/time-chart/format-value'
import type { Run, RunTone } from '../types'

// What a run says in words. The server gives numbers with names; a few names
// have a meaning (contract of #14328), any other is a plain number.

export const numberOf = (run: Run, name: string): number | undefined =>
  run.numbers.find((n) => n.name === name)?.value

/** The number that makes a run red: `failed`, else `errors`. */
export const badName = (run: Run) => ['failed', 'errors'].find((name) => numberOf(run, name) !== undefined)
export const badOf = (run: Run): number | undefined => numberOf(run, badName(run) ?? '')

const LABEL_TONES: Record<string, RunTone> = { err: 'bad', warn: 'warn', ok: 'ok' }

export const runTone = (run: Run): RunTone => {
  const bad = badOf(run)
  if (bad) return 'bad'
  if (bad === 0) return numberOf(run, 'warnings') || numberOf(run, 'problems') || numberOf(run, 'tests') === 0 ? 'warn' : 'ok'
  // No such number: the colours of the card tell, the worst first.
  const tones = run.labels.map((label) => LABEL_TONES[labelTone(label) ?? ''])
  return (['bad', 'warn', 'ok'] as const).find((tone) => tones.includes(tone)) ?? 'none'
}

export const isRed = (run?: Run) => !!run && runTone(run) === 'bad'


/** The result in two or three words, for a row. */
export const shortResult = (run: Run): string => {
  const [failed, errors, tests, warnings, problems] = ['failed', 'errors', 'tests', 'warnings', 'problems'].map((name) => numberOf(run, name))
  if (failed) return `${groupedNumber(failed)} failed`
  if (failed === 0) return tests === 0 ? 'No tests ran' : numberOf(run, 'skipped') ? 'Passed' : 'All passed'
  if (errors) return countOf(errors, 'error')
  if (errors === 0) return warnings ? countOf(warnings, 'warning') : problems ? countOf(problems, 'problem') : 'No problems'
  return run.labels[0]?.text || run.title
}

/** The result as the head of the page says it. */
export const longResult = (run: Run): string => {
  const tests = numberOf(run, 'tests')
  const failed = numberOf(run, 'failed')
  if (tests && failed !== undefined) {
    if (failed) return `${groupedNumber(failed)} of ${countOf(tests, 'test')} failed`
    const skipped = numberOf(run, 'skipped') ?? 0
    return skipped ? `${countOf(tests - skipped, 'test')} passed, ${groupedNumber(skipped)} skipped` : `All ${countOf(tests, 'test')} passed`
  }
  const errors = numberOf(run, 'errors')
  const warnings = numberOf(run, 'warnings')
  if (errors && failed === undefined) return warnings ? `${countOf(errors, 'error')}, ${countOf(warnings, 'warning')}` : countOf(errors, 'error')
  return badName(run) ? shortResult(run) : run.title
}

/** Against the run before. `runs`: newest first. */
export const changeLine = (runs: Run[], i = 0): string => {
  const now = runs[i] && badOf(runs[i])
  const before = runs[i + 1]
  if (!before) return 'The first run.'
  const was = badOf(before)
  if (now === undefined || was === undefined) return ''
  const than = (by: number) => `${groupedNumber(Math.abs(by))} ${by > 0 ? 'more' : 'fewer'}`
  if (now !== was) return `${than(now - was)} than the run before.`
  // As many failed: then what else is not the same.
  const rest = [['warnings', 'warning'], ['problems', 'problem'], ['skipped', 'skipped test'], ['tests', 'test']]
  for (const [name, word] of rest) {
    const by = (numberOf(runs[i], name) ?? 0) - (numberOf(before, name) ?? 0)
    if (by) return `${than(by)} ${wordOf(Math.abs(by), word)} than the run before.`
  }
  return 'Same as the run before.'
}

// A run without tests says nothing of them, nor does a card without a result.
const isGreen = (run: Run) => ['ok', 'warn'].includes(runTone(run)) && numberOf(run, 'tests') !== 0

/** How long it is green, or when it was last. `isAll`: `runs` is every run there is. */
export const greenLine = (runs: Run[], isAll: boolean, now = new Date()): string => {
  if (!runs.length) return ''
  if (!isRed(runs[0])) {
    const red = runs.findIndex((run) => isRed(run))
    const streak = red < 0 ? runs.length : red
    return streak < 2 ? '' : `Not red for ${red < 0 && !isAll ? 'at least ' : ''}${streak} runs.`
  }
  const green = runs.findIndex(isGreen)
  if (green < 0) return isAll ? 'No green run yet.' : `No green run among the last ${runs.length}.`
  return `Last green run: ${whenText(runs[green].at, now)}, ${green === 1 ? 'the run before' : `${green} runs ago`}.`
}

export const whenText = (at: number, now = new Date()): string => {
  const date = new Date(at)
  const time = clock(date, 'min')
  const days = daysBetween(date, now)
  if (days === 0) return `today ${time}`
  if (days === 1) return `yesterday ${time}`
  return `${formatDate(date, date.getFullYear() === now.getFullYear() ? 'D MMM' : 'D MMM YYYY')} ${time}`
}
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const UNITS: Record<string, string> = { seconds: 's', percent: '%', p95: 'ms' }
const NAMES: Record<string, string> = { seconds: 'Time' }

export const numberName = (name: string) => NAMES[name] ?? capital(name.replace(/_/g, ' '))
export const unitOf = (name: string) => UNITS[name] ?? ''
export const numberText = (name: string, value: number | undefined): string => {
  if (value === undefined) return '—'
  if (unitOf(name)) return formatValue(value, unitOf(name))
  return Number.isInteger(value) ? groupedNumber(value) : formatNumber(value)
}

export type RunFact = { name: string; label: string; value: string; change: string }

/** The numbers of a run with what changed since the one before; what failed goes first, the time last. */
export const runFacts = (run: Run, before?: Run): RunFact[] => {
  const place = (name: string) => (name === badName(run) ? 0 : name === 'seconds' ? 2 : 1)
  return [...run.numbers]
    .sort((a, b) => place(a.name) - place(b.name))
    .map(({ name, value }) => {
      const was = before && numberOf(before, name)
      const text = numberText(name, was === undefined ? undefined : Math.abs(value - was))
      const change = !before ? 'first run' : was === undefined ? '' : value === was ? 'no change' : `${value > was ? '+' : '−'}${text} since the last run`
      return { name, label: numberName(name), value: numberText(name, value), change }
    })
}

/** What the charts of a check draw: what is red, or else its first number, and the time. */
export const chartNames = (run: Run): string[] => {
  const names = run.numbers.map((n) => n.name)
  const first = badName(run) ?? names.find((name) => name !== 'seconds')
  const common = ['tests', 'skipped', 'problems', 'warnings', 'files', 'errors', 'requests']
  const second = names.includes('seconds') ? 'seconds' : names.find((name) => name !== first && !common.includes(name))
  return [first, second].filter((name): name is string => !!name)
}

export const chartTitle = (name: string, run: Run): string => {
  if (name === 'seconds') return 'Time of the run'
  return name === 'failed' && numberOf(run, 'tests') !== undefined ? 'Failed tests' : numberName(name)
}
