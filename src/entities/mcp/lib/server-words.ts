import { countOf } from '@/shared/lib/formats/count-text'
import type { IconName } from '@/shared/ui'
import type { McpServer, McpStart } from '../types'
import { durationText } from './call-words'

type Word = { tone: 'ok' | 'err' | 'warn' | 'info'; icon: IconName; text: string }

const STATES: Record<McpServer['state'], Word> = {
  never_called: { tone: 'info', icon: 'info', text: 'Not called yet' },
  answers: { tone: 'ok', icon: 'check', text: 'Answers' },
  unreachable: { tone: 'err', icon: 'plug-off', text: 'No answer' },
  needs_key: { tone: 'warn', icon: 'lock', text: 'Asks for a key' },
  running: { tone: 'info', icon: 'running', text: 'Starting' },
  did_not_start: { tone: 'err', icon: 'plug-off', text: 'Did not start' },
  ended: { tone: 'info', icon: 'stop', text: 'Ended' }
}
/** What was last seen of a server, or of one run of a program. */
export const serverState = (state: McpServer['state']): Word =>
  STATES[state] ?? { tone: 'info', icon: 'info', text: state }

const TRANSPORTS: Record<McpServer['transport'], string> = {
  http: 'HTTP',
  sse: 'HTTP, old kind (SSE)',
  stdio: 'Program (stdio)'
}
export const transportText = (transport: McpServer['transport']) => TRANSPORTS[transport] ?? transport

/** What needs a person first, then by name. */
export const sortServers = (servers: McpServer[]) => {
  const rank = ({ state }: McpServer) => (serverState(state).tone === 'err' ? 0 : 1)
  return [...servers].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

/** «Exit code 1», «Ended by SIGKILL»; '' while it runs. */
export const endText = ({ exit_code: code, signal, error, ended_at: endedAt }: McpStart) => {
  if (error) return 'Could not be started'
  if (signal) return `Ended by ${signal}`
  if (code !== null) return `Exit code ${code}`
  return endedAt ? 'Ended, nobody saw how' : ''
}

/** How long it lived and what it was asked last. */
export const startLine = ({ lived_ms: lived, last_method: method, client }: McpStart) =>
  [lived !== null && `after ${durationText(lived)}`, method && `the agent had asked ${method}`, client]
    .filter(Boolean)
    .join(', ')

// «Error: connect ECONNREFUSED», «ValueError: …», «panic: …»: below it stand the
// stack and the version of the runtime.
const COMPLAINT = /^\S*(error|exception|panic|fatal)\b.*/i
/** The line of stderr that says what went wrong, else the last one. */
export const tellingLine = (stderr: string | null) => {
  const lines = (stderr ?? '').split('\n').map((line) => line.trim()).filter(Boolean)
  return lines.filter((line) => COMPLAINT.test(line)).at(-1) ?? lines.at(-1) ?? ''
}

/** Why a program did not start: its own last words, and how often it happened in a row. */
export const startFailure = (starts: McpStart[]) => {
  const [last] = starts
  if (last?.state !== 'did_not_start') return null
  const firstGood = starts.findIndex(({ state }) => state !== 'did_not_start')
  const inRow = firstGood < 0 ? starts.length : firstGood
  return {
    title: last.error ? 'The program could not be started.' : 'The program ended before its first answer.',
    said: last.error || tellingLine(last.stderr),
    how: last.error ? '' : `${[endText(last), startLine({ ...last, client: null })].filter(Boolean).join(' ')}.`,
    again: inRow > 1 ? `The last ${countOf(inRow, 'start')} ended the same way.` : ''
  }
}

const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/
/** What is wrong with the form of a server; '' when nothing is. `shown`: the address with its key hidden. */
export const nameError = (name: string) => {
  if (!name) return 'Give it a name.'
  if (name === 'mock') return 'This name is taken by Buggregator itself.'
  return NAME.test(name) ? '' : 'Small letters, digits and «-», up to 40.'
}
export const urlError = (url: string, shown = '') => {
  if (!url) return 'Where does the server live?'
  if (!/^https?:\/\/[^/\s]+/i.test(url)) return 'An address that begins with http:// or https://'
  return url !== shown && url.includes('***') ? 'The key is hidden here as ***. Type it again.' : ''
}
