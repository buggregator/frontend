/** An event in one row of a list: each type says it with a plain function `<type>Summary(payload)`. */
export type EventSummary = {
  // The type in words: the tile is only a picture.
  kind: string
  title: string
  // The second line: where from, to whom, how long.
  line: string
  // A short word of the outcome before the second line: «500», «WARNING».
  state?: string
  tone?: 'err' | 'warn'
  // The title is code: a value, a class.
  mono?: boolean
  // The value or the line of code itself, for a place with room for it.
  code?: string
  // Rows of one type with the same text here are one thing that happened many
  // times. Without it: the title and the second line.
  same?: string
}
