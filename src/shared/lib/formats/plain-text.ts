import { previewText } from './preview-text'

const ENTITIES: Record<string, string> = {
  '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'", '&#39;': "'", '&nbsp;': ' ', '&amp;': '&'
}
// Enough of the markup for one line; a dump may be megabytes long.
const READ = 6000

/**
 * The start of a value of a dumper as one line of text. By hand, not by a
 * parser: a list of 500 events asks it for each. Text without markup of a
 * dumper is given as it is, tags in it too: they are the value.
 */
export const dumpText = (value: unknown, max = 160): string => {
  const raw = String(value ?? '')
  const at = raw.search(/<pre[^>]*sf-dump/)
  if (at < 0) return previewText(raw.slice(0, READ), max)
  const text = raw
    .slice(at, at + READ)
    .replace(/<(script|style)\b[\s\S]*?(?:<\/\1>|$)/gi, '')
    .replace(/<[^>]*(?:>|$)/g, '')
    .replace(/&(?:lt|gt|quot|nbsp|amp|#0?39);/g, (e) => ENTITIES[e])
  return previewText(text, max)
}
