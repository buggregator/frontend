import type { CodeRange } from '@/shared/lib/highlight'

export type FrameVars = Record<string, unknown>

export const formatVarValue = (value: unknown): string => {
  if (typeof value === 'string') return value.length > 300 ? value.slice(0, 300) + '…' : value
  if (value === null || typeof value !== 'object') return String(value)
  try {
    const json = JSON.stringify(value, null, 2)
    return json.length > 500 ? json.slice(0, 500) + '…' : json
  } catch {
    return String(value)
  }
}

// Longer names first: `$items` is not `$item` and an «s».
const patternOf = (names: string[]) => {
  const escaped = [...names]
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
  return new RegExp(`(\\$(?:${escaped})|(?:${escaped}))(?=\\b|[^\\w])`, 'g')
}

// Where a line names a variable of the frame, and its value for the tooltip.
export const findVars = (line: string, vars: FrameVars | undefined | null) => {
  const marks: CodeRange[] = []
  const values: string[] = []
  const names = Object.keys(vars ?? {})
  if (!vars || !names.length) return { marks, values }

  for (const match of line.matchAll(patternOf(names))) {
    const bare = match[0].replace(/^\$/, '')
    const value = vars[bare] !== undefined ? vars[bare] : vars[match[0]]
    if (value === undefined) continue
    marks.push({ start: match.index, end: match.index + match[0].length })
    values.push(formatVarValue(value))
  }
  return { marks, values }
}
