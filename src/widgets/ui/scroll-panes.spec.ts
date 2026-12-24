import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// A pane that scrolls has to be positioned. A hidden word (`sr-only`) is placed
// absolutely: with no positioned box inside the pane it stands outside of it and
// gives the page around a scroll of its own, down to an empty screen (#12542).
// jsdom has no layout, so the rule itself is read.
const PANES = [
  ['shell-calm/shell-calm.vue', '.calm__main'],
  ['layout-preview-events/layout-preview-events.vue', '.layout-preview-events__events'],
  ['layout-preview-events/layout-preview-events.vue', '.layout-preview-events__sticky']
]

describe('panes that scroll', () => {
  it.each(PANES)('%s: %s holds its hidden words', (file, pane) => {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8')
    const rule = source.split(`\n${pane} {`)[1]?.split('\n}')[0] ?? ''
    expect(rule).toMatch(/overflow-y(-|: )auto/)
    expect(rule).toMatch(/position: relative|@apply [^;]*\brelative\b/)
  })
})
