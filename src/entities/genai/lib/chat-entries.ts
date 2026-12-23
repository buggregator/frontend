import type { GenAIMessage, GenAIPart, GenAITurn, GenAITurnMessages } from '../types'

// What a call adds to the text of its chat, ready to draw. A tool's result
// comes with a later call and stands at the tool call, once.

export type ToolState =
  | 'done'
  // The chat may still get it.
  | 'waiting'
  // The call that would bring it is not loaded.
  | 'unknown'
  | 'none'
export type ChatEntry =
  | { kind: 'message'; role: string; parts: GenAIPart[] }
  | { kind: 'tool'; call: GenAIPart; result: GenAIPart | null; state: ToolState }
  // Its tool call is not in this chat, or has another result.
  | { kind: 'result'; part: GenAIPart }
  | { kind: 'part'; part: GenAIPart }

export type TurnText = { system: GenAIMessage[]; omitted: number; asked: ChatEntry[]; answer: ChatEntry[] }

type Loaded = ReadonlyMap<string, GenAITurnMessages>
const isCall = (part: GenAIPart) => part.type === 'tool_call'
const isResult = (part: GenAIPart) => part.type === 'tool_call_response'

// By id and by which one with that id: Gemini and Ollama give a tool call no
// id, and some servers number them anew in every answer. The results come in
// the order of the calls.
const counted = () => {
  const seen = new Map<string, number>()
  return (part: GenAIPart) => {
    const id = part.id ?? ''
    const n = seen.get(id) ?? 0
    seen.set(id, n + 1)
    return `${id}#${n}`
  }
}

const madeBy = (own: GenAITurnMessages) => {
  const key = counted()
  return new Map(own.output.flatMap((m) => m.parts.filter(isCall)).map((p) => [key(p), p]))
}

// The results a call sends: each with the tool call sent along with it, or
// the key of one made by a call before.
const givenBy = (own: GenAITurnMessages) => {
  const key = counted()
  const open: GenAIPart[] = []
  const given: { result: GenAIPart; call?: GenAIPart; key: string }[] = []
  for (const part of own.new_messages.flatMap((m) => m.parts)) {
    if (isCall(part)) open.push(part)
    if (!isResult(part)) continue
    const at = open.findIndex((c) => (c.id ?? '') === (part.id ?? ''))
    if (at < 0) given.push({ result: part, key: key(part) })
    else given.push({ result: part, call: open.splice(at, 1)[0], key: '' })
  }
  return given
}

// Which result stands at which tool call. `shown`: the calls on screen, as
// each branch may have a result of its own for the same tool call.
export const toolIndex = (turns: GenAITurn[], loaded: Loaded, shown = turns) => {
  const byId = new Map(turns.map((t) => [t.id, t]))
  const at = new Map(turns.map((t, i) => [t.id, i]))
  const made = new Map([...loaded].map(([id, own]) => [id, madeBy(own)]))
  // Spans know no parent: they follow each other.
  const before = (turn: GenAITurn) =>
    byId.get(turn.parent_id) ?? (turn.link === 'next' ? turns[at.get(turn.id)! - 1] : undefined)

  // The calls to load to know where a result stands. Not the one right before
  // it: that loads by itself, as it is next to it on screen.
  const wanted = new Set<string>()
  // null: no call before made it; undefined: not known until more is loaded.
  const callOf = (turn: GenAITurn, key: string) => {
    const previous = before(turn)
    let t = previous
    for (; t && loaded.has(t.id); t = before(t)) {
      const call = made.get(t.id)!.get(key)
      if (call) return call
    }
    if (!t) return null
    if (t !== previous) wanted.add(t.id)
    return undefined
  }

  const results = new Map<GenAIPart, GenAIPart>()
  // Those with a box of their own: no tool call here, or another result of it.
  const loose = new Set<GenAIPart>()
  for (const turn of shown) {
    const own = loaded.get(turn.id)
    for (const { result, call: sent, key } of own ? givenBy(own) : []) {
      const call = sent ?? callOf(turn, key)
      if (call === undefined) continue
      const first = call && results.get(call)
      if (call && !first) results.set(call, result)
      else if (!first || JSON.stringify(first) !== JSON.stringify(result)) loose.add(result)
    }
  }
  return { results, loose, wanted: [...wanted] }
}
export type ToolIndex = ReturnType<typeof toolIndex>

type Around = { tools: ToolIndex; loaded: Loaded; isLast: boolean; isAllLoaded: boolean; isApart?: boolean }

export const turnText = (turn: GenAITurn, around: Around): TurnText | null => {
  const { tools, loaded, isLast, isAllLoaded } = around
  const own = loaded.get(turn.id)
  if (!own) return null

  const toolEntry = (call: GenAIPart): ChatEntry => {
    const result = tools.results.get(call) ?? null
    const missing = isLast ? 'waiting' : isAllLoaded ? 'none' : 'unknown'
    return { kind: 'tool', call, result, state: result ? 'done' : missing }
  }
  const answerEntry = (part: GenAIPart): ChatEntry =>
    isCall(part) ? toolEntry(part) : { kind: 'part', part }

  const askedEntries = ({ role, parts }: GenAIMessage): ChatEntry[] => {
    const rest = parts.filter((p) => !isResult(p))
    const loose = parts.filter((p) => tools.loose.has(p))
    return [
      ...loose.map((part) => ({ kind: 'result' as const, part })),
      ...(role === 'assistant'
        ? rest.map(answerEntry)
        : rest.length
          ? [{ kind: 'message' as const, role, parts: rest }]
          : [])
    ]
  }

  // A retry sends what the first try did, and that stands above it, unless
  // each has a way of its own.
  const isRetry = turn.link === 'retry' && !around.isApart
  return {
    system: isRetry ? [] : own.system,
    omitted: isRetry ? 0 : own.omitted_messages,
    asked: isRetry ? [] : own.new_messages.flatMap(askedEntries),
    answer: own.output.flatMap((m) => m.parts.map(answerEntry))
  }
}

export const isEmptyTurn = (own: GenAITurnMessages) =>
  !own.system.length && !own.new_messages.length && !own.output.length

export const textOf = (message: GenAIMessage) =>
  message.parts.map((p) => p.content ?? '').filter(Boolean).join('\n\n')

export const jsonLine = (value: unknown) =>
  typeof value === 'string' ? value : (JSON.stringify(value) ?? '')
export const jsonBlock = (value: unknown) =>
  typeof value === 'string'
    ? { code: value, language: 'plaintext' }
    : { code: JSON.stringify(value ?? {}, null, 2), language: 'json' }
