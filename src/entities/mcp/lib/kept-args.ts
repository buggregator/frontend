import type { McpCallDetail } from '../types'
import { isArgs } from './schema-form'

type Args = Record<string, unknown>

// What stands in place of a value hidden before saving.
const MARK = '***'

/** The arguments a repeat of a kept call starts with: what is left of them. */
export const keptArgs = ({ request }: McpCallDetail): Args => (isArgs(request.arguments) ? request.arguments : {})

/** The server does not take a call with a hidden value in it. */
export const hiddenError = (value: unknown) =>
  JSON.stringify(value)?.includes(MARK) ? 'Hidden before saving, *** stands for it. Write the real value.' : ''

/** The same arguments, in whatever order. */
export const isSameArgs = (a: Args, b: Args) => {
  const names = Object.keys(a)
  return names.length === Object.keys(b).length
    && names.every((name) => Object.prototype.hasOwnProperty.call(b, name) && JSON.stringify(a[name]) === JSON.stringify(b[name]))
}

/** 9007199254740993 is …992 by the time the browser has read it: nobody can tell any more. */
export const hasLongNumber = (value: unknown): boolean => {
  if (typeof value === 'number') return Number.isInteger(value) && !Number.isSafeInteger(value)
  return !!value && typeof value === 'object' && Object.values(value).some(hasLongNumber)
}
