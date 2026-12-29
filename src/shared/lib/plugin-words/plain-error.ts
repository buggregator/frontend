// The server gives the message of Lua. A person who does not know Lua gets the
// reason first; the message itself stands under it.

const REASONS: [RegExp, (match: RegExpMatchArray) => string][] = [
  [
    /attempt to index a (?:nil value|non-table object).*?(?:key|field) '([^']+)'/,
    ([, key]) => `It looked for «${key}» in a part of the JSON that this request does not have.`
  ],
  [/attempt to index a (?:nil|non-table)/, () => 'It looked into a part of the JSON that this request does not have.'],
  [/attempt to concatenate/, () => 'It joined a text with a value that this request does not have.'],
  [/ran longer than|time limit|timed? ?out/, () => 'It took too long.'],
  [/memory/, () => 'It took too much memory.'],
  [/queue/, () => 'Too many requests were waiting for it.'],
  [/syntax error|parse error|near '/, () => 'There is a mistake in its text.']
]

/** Plain words for a message; empty when there are none. */
export const plainError = (message: string): string => {
  for (const [pattern, say] of REASONS) {
    const match = message.match(pattern)
    if (match) return say(match)
  }
  return ''
}

/** The line of the file a message names: «grafana.lua:10: …». */
export const errorLine = (message: string): number | null => {
  const line = Number(message.match(/\.lua:(\d+)/)?.[1])
  return line > 0 ? line : null
}

/** A message ends as a sentence, to stand among others. */
export const asSentence = (message: string): string => {
  const text = message.trim()
  return /[.!?]$/.test(text) ? text : `${text}.`
}
