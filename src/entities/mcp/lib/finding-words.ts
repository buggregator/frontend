import { useFormats } from '@/shared/lib/formats'
import { countOf, numberText } from '@/shared/lib/formats/count-text'
import type { IconName } from '@/shared/ui'
import type { DiffLine } from '@/shared/ui/diff-lines'
import type { McpFacts, McpFinding, McpFindingKind } from '../finding-types'
import { durationText, isByHand, startedText } from './call-words'
import { PROTOCOL_WORDS } from './explain-call'
import { tellingLine } from './server-words'

const { formatFileSize } = useFormats()

export type FindingWords = {
  icon: IconName
  title: string
  text: string
  // In the words of the server itself.
  said?: string
  // How we know.
  proof: string
}

const words = (...parts: (string | number | boolean | null | undefined)[]) => parts.filter(Boolean).join(' ')
// The server cuts a longer value there, and makes a text of it.
const CUT_AT = 199
const isCut = (value: unknown) => typeof value === 'string' && value.length >= CUT_AT
// It measures in bytes: a list over that comes as a text, also when nothing of it is cut.
const isReshaped = (value: unknown) => typeof value === 'string' && new TextEncoder().encode(value).length >= CUT_AT
const valueText = (value: unknown) =>
  typeof value === 'string' ? `«${value}${isCut(value) && !value.endsWith('…') ? '…' : ''}»` : JSON.stringify(value)

const THINGS: Record<string, string> = { 'resources/read': 'resource', 'prompts/get': 'prompt' }

type Of<K extends McpFindingKind> = Extract<McpFinding, { kind: K }>
// `name`: of the tool, else the message of the protocol.
type Say<K extends McpFindingKind> = (facts: McpFacts[K], finding: Of<K>, name: string) => FindingWords

const endOf = ({ signal, exit_code: code, end_seen: isSeen, lived_ms: lived }: McpFacts['did_not_start']) => {
  const after = durationText(lived)
  if (!isSeen) return 'Nobody saw how it ended.'
  const end = signal ? `Ended by ${signal}` : code !== null ? `Exit code ${code}` : 'Ended'
  return `${words(end, after && `after ${after}`)}.`
}
const oftenOf = ({ starts, failed_starts: failed, end_seen: isSeen }: McpFacts['did_not_start']) =>
  isSeen && starts > 1 && `${failed} of the last ${starts} starts ended badly.`

const SAY: { [K in McpFindingKind]: Say<K> } = {
  did_not_start: (f, { server, sure }) => ({
    icon: 'plug-off',
    title: f.error ? `The program of ${server.name} could not be started` : `The server ${server.name} does not start`,
    text: words(!f.error && endOf(f), oftenOf(f)),
    said: f.error || tellingLine(f.stderr),
    proof: f.error
      ? 'The system refused to start it.'
      : sure ? 'The program ended before its first answer.' : 'No answer of it came, and then it was gone. It may have been stopped on purpose.'
  }),
  broke_down: (f, { server }) => ({
    icon: 'plug-off',
    title: `The server ${server.name} broke down`,
    text: words(endOf(f), oftenOf(f)),
    said: f.error || tellingLine(f.stderr),
    proof: 'It had answered, and then ended by itself with an error.'
  }),
  no_answer: (f, { server }) => ({
    icon: 'clock',
    title: `The server ${server.name} says nothing`,
    text: `The program had been running for ${durationText(f.running_ms)} and had not answered yet.`,
    said: tellingLine(f.stderr),
    proof: 'It runs, and no answer of it has come.'
  }),
  stray_output: (f, { server }) => ({
    icon: 'terminal',
    title: `Stray lines in the output of ${server.name}`,
    text: 'Only messages of the protocol may stand there. Write everything else to stderr.',
    said: f.lines?.join('\n'),
    proof: `${countOf(f.line_count, 'line')} on stdout ${f.line_count === 1 ? 'is no message' : 'are no messages'} of the protocol.`
  }),
  unreachable: (f, { server }) => ({
    icon: 'plug-off',
    title: `The server ${server.name} cannot be reached`,
    text: 'Is it running, and is its address right?',
    said: f.text ?? '',
    proof: words('The last request to it failed', f.http_status ? `with HTTP ${f.http_status}.` : 'without an answer.')
  }),
  needs_key: (f, { server }) => ({
    icon: 'lock',
    title: `The server ${server.name} asks for a key`,
    text: 'The agent sent none, or the server did not take it.',
    said: f.text ?? '',
    proof: words('The last request was refused', f.http_status && `with HTTP ${f.http_status}`).concat('.')
  }),
  failed: (f, { method, count }, name) => {
    const byHand = isByHand(f) ? ' Called by hand from these pages.' : ''
    const isLost = f.state === 'lost'
    const thing = THINGS[method ?? ''] ?? 'tool'
    const how = f.state === 'protocol_error'
      ? words(`Error of the protocol${f.code ? `, ${f.code}` : ''}.`, f.explain && PROTOCOL_WORDS[f.explain])
      : `The ${thing} itself said no.`
    return {
      icon: isLost ? 'plug-off' : 'error',
      title: isLost ? `${name} got no answer` : `${name} fails`,
      text: words(isLost ? 'The connection or the program ended first.' : how, f.worked_call_id && 'A later call of it in that run went well.'),
      said: f.text ?? '',
      proof: `${count === 1 ? 'One call ended like this.' : `${numberText(count)} calls ended in the same way.`}${byHand}`
    }
  },
  unknown_tool: (f, { server, method }, name) => ({
    icon: 'blocked',
    title: `${server.name} has no ${THINGS[method ?? ''] ?? 'tool'} ${name}`,
    text: 'It was asked for all the same. Was it renamed, or is the list of the agent old?',
    said: f.text ?? '',
    proof: `The server refused the call${f.code ? ` with ${f.code}` : ''}.`
  }),
  version: (f, { server }) => ({
    icon: 'blocked',
    title: `${server.name} does not speak this version of the protocol`,
    text: 'The agent and the server found no version they both know.',
    said: f.text ?? '',
    proof: `The server refused the call${f.code ? ` with ${f.code}` : ''}.`
  }),
  big_answer: (f, _, name) => {
    const isOver = f.client === f.limit_of
    const isCounted = f.chars !== null
    const size = f.chars === null ? formatFileSize(f.size) : countOf(f.chars, 'character')
    const limit = `${numberText(f.limit_chars)} characters`
    return {
      icon: 'alert',
      title: isOver ? 'An answer too long for the agent' : `A very long answer of ${name}`,
      text: words(`${name} returned ${size}${isOver ? `, ${isCounted ? '' : 'probably '}more than the limit of Claude Code` : ''}.`, 'Add a limit or pages to the tool.'),
      proof: words(
        isOver ? `The limit of Claude Code is ${limit}.` : 'Measured. Agents have limits of their own, and the one of this agent is not known.',
        !isCounted && 'Only the bytes were counted, not the characters.'
      )
    }
  },
  slow: (f, { count }, name) => ({
    icon: 'clock',
    title: `${name} takes up to ${durationText(f.slowest_ms)}`,
    text: words(
      `${numberText(count)} of ${countOf(f.calls_total, 'call')} ${count === 1 ? 'was' : 'were'} slow.`,
      count > 1 && `The slow ones usually take ${durationText(f.median_ms)}.`,
      f.progress && 'It reports its progress.'
    ),
    proof: `Measured. Slow means ${durationText(f.slow_ms)} or more, set by mcp_debug.slow_ms.`
  }),
  answered_twice: (f, { count }, name) => ({
    icon: 'copy',
    title: `${name} sends ${count >= f.calls_total ? 'every answer' : 'answers'} twice`,
    text: 'Once as text, once as a structure.',
    proof: `${numberText(count)} of ${countOf(f.calls_total, 'answer')}.`
  }),
  cancelled: (f, { count }, name) => ({
    icon: 'stop',
    title: `The agent did not wait for ${name}`,
    text: `${numberText(count)} of ${countOf(f.calls_total, 'call')} cancelled, the longest after ${durationText(f.longest_ms)}. Why is not known.`,
    proof: 'The call was cancelled before its answer came.'
  }),
  queue: (f, _, name) => ({
    icon: 'queue',
    title: `Calls of ${name} wait for each other`,
    text: `${numberText(f.in_a_row)} calls went one by one, ${durationText(f.total_ms)} in all. The tool does not say whether it only reads. If it does, mark it with readOnlyHint, and the agent may call it several times at once.`,
    proof: 'Each call began right after the end of the one before. The agent may have had another reason.'
  }),
  wrong_argument: (f, { count }, name) => {
    const often = count > 1 ? 'The model keeps' : 'The model began by'
    const first = f.sent_missing ? `Without ${f.argument} the call failed` : `With ${valueText(f.sent)} the call failed`
    const then = f.worked_missing ? 'and went well without it' : `with ${valueText(f.worked)} it went well`
    return {
      icon: 'repeat',
      title: f.sent_missing ? `${often} leaving out ${f.argument} of ${name}` : `${often} getting ${f.argument} of ${name} wrong`,
      text: words(`${first}, ${then}.`, f.runs > 1 && `It happened in ${numberText(f.runs)} runs.`),
      proof: 'An error, and then the same call went well with only this argument changed.'
    }
  },
  same_again: (f, _, name) => ({
    icon: 'copy',
    title: `${name} was called again with the same arguments`,
    text: words(`The same call had gone well before, ${startedText(f.first_at)}.`, f.destructive && 'The server says that this tool may destroy something.'),
    proof: 'The same run and the same arguments, after the first call had ended. It may have been meant.'
  }),
  costly_unused: (f, _, name) => ({
    icon: 'cut',
    title: `${name} costs more than it gives`,
    text: `Its description takes about ${countOf(f.tokens_about, 'token')} of the ${numberText(f.server_tokens_about)} of the whole server, and no call of it is kept.`,
    proof: `Characters divided by four. Never called: in the ${countOf(f.calls_of_server, 'call')} of this server that are kept.`
  })
}

/** What is wrong, in a sentence, and how we know. */
export const findingWords = (finding: McpFinding): FindingWords => {
  const { kind, facts, tool, method, server } = finding
  const say = SAY[kind] as ((facts: unknown, finding: McpFinding, name: string) => FindingWords) | undefined
  const name = tool || method || server.name
  // A newer server knows more kinds.
  return say?.(facts, finding, name) ?? { icon: 'alert', title: `${name}: ${String(kind).replace(/_/g, ' ')}`, text: '', proof: '' }
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** The schema of the argument as it is, and with the value that worked; none where that would not help. */
export const findingFix = (finding: McpFinding): DiffLine[] => {
  if (finding.kind !== 'wrong_argument') return []
  const { argument, schema, worked, worked_missing: isLeftOut, sent_missing: wasLeftOut } = finding.facts
  if (!isObject(schema) || isLeftOut || wasLeftOut || isReshaped(worked) || 'enum' in schema || 'examples' in schema) return []
  const line = (value: object) => `${JSON.stringify(argument)}: ${JSON.stringify(value)}`
  return [{ text: line(schema), is: 'was' }, { text: line({ ...schema, examples: [worked] }), is: 'now' }]
}
