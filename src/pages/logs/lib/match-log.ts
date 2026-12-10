import type { LogLine } from './log-line'
import type { LogsFilters } from './logs-filters'

// SQLite's lower() folds A-Z only: the same here, so a live line matches
// exactly what the server would list.
const asciiLower = (s: string) => s.replace(/[A-Z]/g, (c) => c.toLowerCase())

// The search split as the server splits it (searchTerms in
// modules/sentry/logs_stream.go): words; text in double quotes stays one
// phrase; an unclosed quote runs to the end.
export const searchTerms = (search: string): string[] =>
  search.split('"').flatMap((part, i) => {
    if (i % 2 === 1) {
      const phrase = part.trim()
      return phrase ? [phrase] : []
    }
    return part.split(/\s+/).filter(Boolean)
  })

// The text values of the attributes, as the server reads them with
// json_tree: strings and numbers at any depth; not keys, booleans or null,
// and not the "type" of a Sentry {value, type} pair.
const attributeTexts = (node: unknown, out: string[] = []): string[] => {
  if (typeof node === 'string') out.push(node)
  else if (typeof node === 'number') out.push(String(node))
  else if (Array.isArray(node)) node.forEach((item) => attributeTexts(item, out))
  else if (node && typeof node === 'object') {
    const bag = node as Record<string, unknown>
    for (const [key, value] of Object.entries(bag)) {
      if (key === 'type' && 'value' in bag) continue
      attributeTexts(value, out)
    }
  }
  return out
}

// Whether a live line belongs on screen under these filters: the server's
// rules for the list — source, level, channel, service and trace as picked,
// and the search: every word or "quoted phrase" in the message or in an
// attribute value (#9332).
export const matchesLog = (line: LogLine, f: LogsFilters): boolean => {
  if (f.sources.length && !f.sources.includes(line.source)) return false
  if (f.levels.length && !f.levels.includes(line.level)) return false
  if (f.channel && line.channel !== f.channel) return false
  if (f.service && line.service_name !== f.service) return false
  if (f.trace && line.trace_id !== f.trace) return false
  const terms = searchTerms(f.q).map(asciiLower)
  if (!terms.length) return true
  const texts = [line.body, ...attributeTexts(line.attributes)].map(asciiLower)
  return terms.every((term) => texts.some((text) => text.includes(term)))
}
