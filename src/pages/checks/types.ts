import type { PluginLabel } from '@/entities/plugin'

// The history of runs (/api/plugin-series): a few numbers of every card of a
// plugin that names a series. It outlives the cards.
export type RunNumber = { name: string; value: number }

export type Run = {
  // The card of the run.
  event: string
  // false: the card was cleared.
  stored: boolean
  // Unix milliseconds.
  at: number
  title: string
  labels: PluginLabel[]
  numbers: RunNumber[]
}

export type Check = {
  project: string
  plugin: string
  series: string
  // How many runs the server keeps of it.
  runs: number
  // The newest 30, newest first.
  last: Run[]
}

export type CheckKey = Pick<Check, 'project' | 'plugin' | 'series'>

// bad: red. warn: nothing failed, but look. none: the card does not say.
export type RunTone = 'bad' | 'warn' | 'ok' | 'none'
