// The server gives the message of Lua. A person who does not know Lua gets the
// reason first; the message itself stands under «Details». The words tell what
// the plugin did, never what the request lacks: one alert of two may have the
// part, or the part is a table of the plugin itself.

type Told = {
  // The text of the plugin: with it the missing part has a name.
  source?: string
  // The request it is about, inside a sentence.
  on?: string
}

const NO_KEY = /attempt to index a (?:nil value|non-table object).*?(?:key|field) '([^']+)'/
const NOT_NIL = /non-table object\((?!nil)/

// The messages of the server and of its Lua engine.
const REASONS: [RegExp, (on: string) => string][] = [
  [/attempt to index a (?:nil|non-table)/, (on) => `On ${on} the plugin looked into a part that is not there.`],
  [/perform concat operation between (?:nil|.* and nil)/, (on) => `On ${on} the plugin joined a text with a value that is not there.`],
  [/perform \w+ operation between (?:nil|.* and nil)/, (on) => `On ${on} the plugin counted with a value that is not there.`],
  [/attempt to compare (?:nil|.* with nil)/, (on) => `On ${on} the plugin compared with a value that is not there.`],
  [/ran longer than/, () => 'The plugin took too long.'],
  [/used more than \d+ MB of memory/, () => 'The plugin took too much memory.'],
  [/events already wait for|busy with other events/, () => 'Too many requests were waiting for the plugin.'],
  // Of what was sent, so before the mistakes in the file.
  [/XML syntax error/, () => 'The XML that came is broken or cut off.'],
  [/syntax error|parse error|near '/, () => 'There is a mistake in its text.']
]

// «annotations» of «a.annotations.summary»; empty when the line leaves a doubt:
// a lone name (a variable), two parts, a key in brackets, a part that is written.
const missingPart = (message: string, key: string, source: string): string => {
  const text = (source.split('\n')[(errorLine(message) ?? 0) - 1] ?? '')
    .replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""')
    .replace(/--.*/, '')
  const isKeyInBrackets = /[\w\])]\s*\[\s*["A-Za-z_][^\]]*\](?!\s*=\s*\{)/.test(text)
  if (!/^\w+$/.test(key) || isKeyInBrackets || new RegExp(`\\.${key}\\s*=(?!=)`).test(text)) return ''
  const reads = text.matchAll(new RegExp(`(\\.?)([A-Za-z_]\\w*|[\\])])\\.${key}\\b`, 'g'))
  const parts = new Set([...reads].map(([, dot, part]) => (dot ? part : '')))
  return parts.size === 1 ? [...parts][0] : ''
}

/** Plain words for a message; empty when there are none. */
export const plainError = (message: string, { source = '', on = 'this request' }: Told = {}): string => {
  const key = message.match(NO_KEY)?.[1]
  if (key && NOT_NIL.test(message)) return `On ${on} the plugin looked for «${key}» in a value that has no parts.`
  if (key) {
    const part = missingPart(message, key, source)
    return part
      ? `On ${on} the plugin looked for «${part}.${key}» and found no «${part}».`
      : `On ${on} the plugin looked for «${key}» in a part that is not there.`
  }
  // The name of the file is no reason: «memory-alerts.lua:5: …».
  const said = message.replace(/\S+\.lua(?=:\d)/g, '')
  return REASONS.find(([pattern]) => pattern.test(said))?.[1](on) ?? ''
}

/** The same for a message on a port; there are always words. */
export const plainMessageError = (message: string, source = ''): string => {
  const known = plainError(message, { source, on: 'this message' })
  if (known) return known.replace('Too many requests', 'Too many messages')
  // error("…") of the plugin itself: its own words, without the place in the file.
  const own = message.match(/\.lua:\d+(?::\d+)?: ([^]+)$/)?.[1]
  if (own) return `The plugin says: ${asSentence(own)}`
  return asSentence(message.charAt(0).toUpperCase() + message.slice(1))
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
