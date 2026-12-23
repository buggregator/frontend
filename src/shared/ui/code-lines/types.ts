import type { CodeRange } from '../../lib/highlight'

export type CodeLine = {
  number: number
  text: string
  // Parts of the line that react to the pointer, e.g. variables with a known value.
  marks?: CodeRange[]
}
