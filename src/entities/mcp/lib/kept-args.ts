import type { McpCallDetail } from '../types'
import { isArgs, lostNumbers } from './schema-form'

type Args = Record<string, unknown>

// What stands in place of a value hidden before saving.
const MARK = '***'

/** The arguments a repeat of a kept call starts with. Of cut ones the server gives a shorter object: nobody sent that. */
export const keptArgs = ({ request, repeat }: McpCallDetail): Args => {
  const isKept = repeat?.arguments === 'whole' || repeat?.arguments === 'hidden'
  return isKept && isArgs(request.arguments) ? request.arguments : {}
}

/** The server does not take a call with a hidden value in it. */
export const hiddenError = (value: unknown) =>
  JSON.stringify(value)?.includes(MARK) ? 'Hidden before saving, *** stands for it. Write the real value.' : ''

/** The same arguments, in whatever order. */
export const isSameArgs = (a: Args, b: Args) => {
  const names = Object.keys(a)
  return names.length === Object.keys(b).length
    && names.every((name) => Object.prototype.hasOwnProperty.call(b, name) && JSON.stringify(a[name]) === JSON.stringify(b[name]))
}

/**
 * 9007199254740993 is …992 by the time the browser has read it. A long fraction
 * is told by `start` alone, the first characters of the arguments as they were sent.
 */
export const hasLongNumber = (value: unknown, start: string | null = null): boolean => {
  const lost = lostNumbers(start ?? '')
  const isIn = (v: unknown): boolean => {
    if (typeof v === 'number') return !Number.isFinite(v) || (Number.isInteger(v) && !Number.isSafeInteger(v)) || lost.includes(v)
    return !!v && typeof v === 'object' && Object.values(v).some(isIn)
  }
  return isIn(value)
}

const quoted = (word: string) => (/^[\w./:@-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`)
/** A kept call from the terminal; «» when it is no call of a tool. `baseUrl`: of the status. */
export const repeatCommand = ({ call, repeat }: McpCallDetail, baseUrl: string | undefined, isChanged = repeat?.arguments !== 'whole') => {
  if (call.method !== 'tools/call') return ''
  return [
    'buggregator mcp repeat', quoted(call.id),
    baseUrl && `-to ${quoted(baseUrl.replace(/\/mcp\/$/, ''))}`,
    call.project && call.project !== 'default' && `-project ${quoted(call.project)}`,
    isChanged && "-args '{…}'"
  ].filter(Boolean).join(' ')
}
