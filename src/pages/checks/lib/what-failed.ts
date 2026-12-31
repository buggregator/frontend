import { isKnownBlock, type PluginPayload } from '@/entities/plugin'
import type { Run } from '../types'
import { numberOf } from './run-words'

// What failed, read from the blocks of the card: it goes away with the card.
export type Failure = { name: string; text: string }

const SHOWN_LINES = 2
const lead = (text: string) =>
  text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, SHOWN_LINES).join(' · ')

const cellsOf = (columns: string[], row: string[]) => (name: string) => row[columns.indexOf(name)] ?? ''

/**
 * A titled code or text is one thing that failed (a test and its message, a
 * finding of a scanner); so is a row of a table that has a message.
 */
export const failuresOf = ({ blocks }: Pick<PluginPayload, 'blocks'>): Failure[] =>
  (blocks ?? []).filter(isKnownBlock).flatMap((block): Failure[] => {
    if (block.type === 'code' && block.title) return [{ name: block.title, text: lead(block.code) }]
    if (block.type === 'text' && block.title) return [{ name: block.title, text: lead(block.text) }]
    if (block.type !== 'table' || !block.columns.includes('Message')) return []
    return block.rows.map((row) => {
      const cell = cellsOf(block.columns, row)
      const level = cell('Level') || cell('Severity')
      return {
        name: cell('Test') || cell('Place') || cell('Rule'),
        text: `${lead(cell('Message'))}${level && level !== 'error' ? ` (${level})` : ''}`
      }
    })
  })

/** How many there are: a card holds only the first few hundred. */
export const failuresCount = (run: Run, failures: Failure[]): number => {
  const [problems, errors, warnings] = ['problems', 'errors', 'warnings'].map((name) => numberOf(run, name) ?? 0)
  return Math.max(failures.length, numberOf(run, 'failed') ?? Math.max(problems, errors + warnings))
}

const TOLD = 10

type Red = { name: string; result: string; failures: Failure[]; total: number; event?: string }

/** For an AI agent connected over MCP: what is red, in words, and what to do about it. */
export const askToMakeGreen = ({ name, result, failures, total, event }: Red): string => {
  const list = failures.slice(0, TOLD).map((f) => `- ${f.name}${f.text ? `: ${f.text}` : ''}`)
  const rest = total - TOLD
  return [
    `The last run of "${name}" is red: ${result}.`,
    ...(list.length ? ['', 'What failed:', ...list, ...(rest > 0 ? [`- and ${rest.toLocaleString('en-US')} more`] : []), ''] : []),
    `${event ? `The whole report is the event ${event} in Buggregator, read it over MCP. ` : ''}Fix the code, not the check. Then run it again the same way and look in Buggregator whether it is green.`
  ].join('\n')
}
