import { ApiError } from '@/shared/lib/api-request'
import { numberText } from '@/shared/lib/formats/count-text'
import type { McpTool, McpWhyNot } from '../list-types'

export const tokensText = (tokens: number) => `~${numberText(tokens)} tokens`

/** What the server says a tool does to the world. */
export const toolMark = ({ annotations }: Pick<McpTool, 'annotations'>): { text: string; tone?: 'warn' } | null => {
  if (annotations?.readOnlyHint === true) return { text: 'read only' }
  if (annotations?.destructiveHint === true) return { text: 'destroys', tone: 'warn' }
  return null
}
const MARKS: Record<string, [yes: string, no: string]> = {
  readOnlyHint: ['only reads', 'changes something'],
  destructiveHint: ['may destroy', 'destroys nothing'],
  idempotentHint: ['the same call twice does no more than one', 'every call does its work again'],
  openWorldHint: ['reaches outside', 'stays inside its own data']
}
export const marksText = ({ annotations }: Pick<McpTool, 'annotations'>) =>
  Object.entries(MARKS).flatMap(([key, [yes, no]]) => {
    const value = annotations?.[key]
    return typeof value === 'boolean' ? [value ? yes : no] : []
  }).join(', ') || 'none: the server does not say what it does'

/** Why the person is asked before the call. */
export const confirmText = (tool: Pick<McpTool, 'annotations'>) =>
  toolMark(tool)?.tone === 'warn'
    ? 'The server says that this tool may destroy something.'
    : 'The server does not say that this tool is safe: it may change something.'

const WHY_NOT: Record<McpWhyNot, string> = {
  program: 'This server is a program. Only an agent starts it, Buggregator never does.',
  old_sse: 'This server speaks the old kind of HTTP (SSE). Buggregator does not ask such a server itself.',
  not_connected: 'This server is no longer set up, so there is no address to ask.',
  forward_off: 'Whoever runs Buggregator switched off passing requests on (mcp_debug.forward).',
  repeat_off: 'Whoever runs Buggregator switched off calls by hand (mcp_debug.repeat).',
  service: 'This is a message of the protocol, not a call of a tool.'
}
export const whyNotText = (why: McpWhyNot | null | undefined) =>
  (why && WHY_NOT[why]) ?? 'This Buggregator server cannot do that yet. Update it.'

export type McpProblem = { reason: string; title: string; text: string }
const TITLES: Record<string, string> = {
  key_needed: 'The server asks for a key.',
  confirm_required: 'This tool needs your yes first.',
  arguments_needed: 'Some arguments are missing.',
  not_reached: 'The server was not reached.',
  bad_answer: 'The server did not answer as an MCP server does.',
  busy: 'Too many calls are open already.',
  not_running: 'This call is already over, or no longer waits.'
}
/** What went wrong with something the person asked for. `isCall`: the tool itself may have been called. */
export const problemOf = (e: unknown, isCall = false): McpProblem => {
  const text = e instanceof Error ? e.message : String(e)
  const { reason, status, unsupported } = e instanceof ApiError ? e : { reason: '', status: 0, unsupported: false }
  if (isCall && !reason && (!status || status >= 500)) {
    return {
      reason: 'unsure',
      title: 'Nobody knows whether the tool was called.',
      text: `${text}. Look at the calls before you send it again.`
    }
  }
  if (unsupported && !reason) return { reason, title: 'It did not work.', text: 'There is no such server or call, or this Buggregator server is too old for it.' }
  const why = WHY_NOT[reason as McpWhyNot]
  if (why) return { reason, title: 'Not from here.', text: why }
  return { reason, title: TITLES[reason] ?? 'It did not work.', text }
}
