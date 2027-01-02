import type { IconName } from '@/shared/ui'
import type { McpCallDetail, McpExplainKey } from '../types'
import { durationText, isByHand } from './call-words'

export type CallNote = { tone: 'err' | 'warn' | 'info'; icon?: IconName; title: string; text: string }

export const PROTOCOL_WORDS: Record<McpExplainKey, string> = {
  unknown_tool: 'There is no tool with this name.',
  invalid_params: 'The server did not accept the parameters.',
  header_mismatch: 'The header names one tool, the body names another.',
  missing_capability: 'The server wanted to ask a person, but this client had not said that it can ask.',
  unsupported_version: 'The server does not speak this version of the protocol.',
  method_not_found: 'The server does not know this method.',
  other: ''
}
// Errors the server finds before it does any work.
const NOT_REACHED: McpExplainKey[] = [
  'unknown_tool', 'method_not_found', 'header_mismatch', 'unsupported_version', 'invalid_params'
]
const THINGS: Record<string, string> = { 'resources/read': 'resource', 'prompts/get': 'prompt' }

const said = (...parts: (string | number | boolean | null | undefined)[]) => parts.filter(Boolean).join(' ')

/** What a call that did not simply end well means; nothing for a good one. */
export const explainCall = ({ call, explain }: McpCallDetail): CallNote | null => {
  const { state, http_status: http } = call
  const thing = THINGS[call.method] ?? 'tool'
  if (state === 'protocol_error') {
    const code = call.error?.code ?? explain?.code
    // Of the others a tool that broke may be the cause.
    const isBefore = !!explain && NOT_REACHED.includes(explain.key)
    const reach = isBefore && !call.service && `It did not get to the ${thing}.`
    return {
      tone: 'err',
      icon: 'blocked',
      title: said(`Error of the protocol${code ? `, ${code}` : ''}.`, reach),
      text: said(explain && PROTOCOL_WORDS[explain.key], isBefore && 'Usually the code is to blame, not the model.')
    }
  }
  if (state === 'tool_error') {
    return {
      tone: 'err',
      title: `The ${thing} itself said no.`,
      text: said(
        !isByHand(call) && 'The model reads this answer and may try again.',
        http && http < 400 && `HTTP says ${http}, so a plain list of requests shows it as a success.`
      )
    }
  }
  if (state === 'cancelled') {
    const after = durationText(call.duration_ms)
    return {
      tone: 'warn',
      icon: 'stop',
      title: after ? `Cancelled after ${after}.` : 'Cancelled.',
      text: `${isByHand(call) ? 'A person stopped it' : 'The agent did not wait for the answer'}. The server may still be working.`
    }
  }
  if (state === 'lost') {
    return {
      tone: 'err',
      icon: 'plug-off',
      title: 'The answer never came.',
      text: 'The server closed the connection first, or Buggregator was restarted.'
    }
  }
  return null
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** «status: PAID»: what the next good call sent otherwise. */
export const changedArgs = (before: unknown, after: unknown) => {
  if (!isObject(before) || !isObject(after)) return ''
  const same = (key: string) => JSON.stringify(before[key]) === JSON.stringify(after[key])
  const textOf = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v))
  return [
    ...Object.keys(after).filter((k) => !same(k)).map((k) => `${k}: ${textOf(after[k])}`),
    ...Object.keys(before).filter((k) => !(k in after)).map((k) => `no ${k}`)
  ].join(', ')
}
