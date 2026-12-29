// The server gives the message of Lua. A person who does not know Lua gets the
// reason in the words of the data; the message itself stands under «Details».

type Told = {
  // The text of the plugin: with it the missing part has a name.
  source?: string
  // The request it is about, as a sentence starts.
  who?: string
}

const NO_KEY = /attempt to index a (?:nil value|non-table object).*?(?:key|field) '([^']+)'/
const NOT_NIL = /non-table object\((?!nil)/

const REASONS: [RegExp, (it: string) => string][] = [
  [/attempt to index a (?:nil|non-table)/, (it) => `The plugin reads a part that ${it} does not have.`],
  [/attempt to concatenate/, (it) => `The plugin joins a text with a value that ${it} does not have.`],
  [/ran longer than|time limit|timed? ?out/, () => 'The plugin took too long.'],
  [/memory/, () => 'The plugin took too much memory.'],
  [/queue/, () => 'Too many requests were waiting for the plugin.'],
  [/syntax error|parse error|near '/, () => 'There is a mistake in its text.']
]

// «annotations» of «a.annotations.summary». A lone name is a variable of the
// plugin and says nothing about the JSON; two different parts leave a doubt.
const missingPart = (message: string, key: string, source: string): string => {
  const text = source.split('\n')[(errorLine(message) ?? 0) - 1] ?? ''
  if (!/^\w+$/.test(key)) return ''
  const reads = text.matchAll(new RegExp(`(\\.?)([A-Za-z_]\\w*|[\\])])\\.${key}\\b`, 'g'))
  const parts = new Set([...reads].map(([, dot, part]) => (dot ? part : '')))
  return parts.size === 1 ? [...parts][0] : ''
}

/** Plain words for a message; empty when there are none. */
export const plainError = (message: string, { source = '', who = 'This request' }: Told = {}): string => {
  const it = who.charAt(0).toLowerCase() + who.slice(1)
  const key = message.match(NO_KEY)?.[1]
  if (key && NOT_NIL.test(message)) return `The plugin reads «${key}» from a part that is something else in ${it}.`
  if (key) {
    const part = missingPart(message, key, source)
    return part
      ? `${who} has no «${part}», and the plugin reads «${part}.${key}».`
      : `The plugin reads «${key}» from a part that ${it} does not have.`
  }
  return REASONS.find(([pattern]) => pattern.test(message))?.[1](it) ?? ''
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
