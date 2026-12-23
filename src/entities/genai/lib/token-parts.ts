import type { GenAICall } from '../types'

export type TokenPart = {
  id: 'new' | 'cache-read' | 'cache-write' | 'answer' | 'reasoning'
  label: string
  // null: not reported.
  tokens: number | null
  percent: number
}
export type TokenGroup = { id: 'input' | 'output'; label: string; total: number | null; parts: TokenPart[] }

type Extra = [TokenPart['id'], string, number | null]

// The total split into what is named (`extras`) and the rest: the parts are
// inside the total, never on top of it.
const group = (
  id: TokenGroup['id'],
  label: string,
  total: number | null,
  rest: [TokenPart['id'], string],
  extras: Extra[]
): TokenGroup => {
  if (total === null) return { id, label, total, parts: [] }
  const named = extras.reduce((n, [, , tokens]) => n + (tokens ?? 0), 0)
  const base = Math.max(total, named) || 1
  const all: Extra[] = [[...rest, Math.max(0, total - named)], ...extras]
  return {
    id,
    label,
    total,
    parts: all.map(([partId, partLabel, tokens]) => ({
      id: partId,
      label: partLabel,
      tokens,
      percent: ((tokens ?? 0) / base) * 100
    }))
  }
}

export const tokenParts = (call: GenAICall): [TokenGroup, TokenGroup] => [
  group('input', 'Input', call.input_tokens, ['new', 'new'], [
    ['cache-read', 'cache read', call.cached_tokens],
    ['cache-write', 'cache write', call.cache_write_tokens]
  ]),
  group('output', 'Output', call.output_tokens, ['answer', 'answer'], [
    ['reasoning', 'reasoning', call.reasoning_tokens]
  ])
]
