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
  // Its tool call is not in this chat.
  | { kind: 'result'; part: GenAIPart }
  | { kind: 'part'; part: GenAIPart }

export type TurnText = { system: GenAIMessage[]; omitted: number; asked: ChatEntry[]; answer: ChatEntry[] }

type Loaded = ReadonlyMap<string, GenAITurnMessages>
const partsOf = (messages: GenAIMessage[], type: string) =>
  messages.flatMap((m) => m.parts.filter((p) => p.type === type))

// Gemini and Ollama give a tool call no id: the results come in the order of
// the calls of the answer before them.
const keysOf = (parts: GenAIPart[], owner: string) => {
  let nameless = 0
  return new Map(parts.map((p) => [p, p.id || `${owner}#${nameless++}`]))
}

export const toolIndex = (turns: GenAITurn[], loaded: Loaded) => {
  const keys = new Map<GenAIPart, string>()
  const calls = new Set<string>()
  const results = new Map<string, GenAIPart>()
  for (const turn of turns) {
    const own = loaded.get(turn.id)
    if (!own) continue
    // An old answer sent along: its calls are answered in the same messages.
    const sent = partsOf(own.new_messages, 'tool_call')
    const made = partsOf(own.output, 'tool_call')
    const given = partsOf(own.new_messages, 'tool_call_response')
    const giver = sent.length ? `${turn.id}-sent` : turn.parent_id
    for (const [part, key] of [...keysOf(sent, giver), ...keysOf(made, turn.id)]) {
      keys.set(part, key)
      calls.add(key)
    }
    for (const [part, key] of keysOf(given, giver)) {
      keys.set(part, key)
      if (!results.has(key)) results.set(key, part)
    }
  }
  return { keys, calls, results }
}
export type ToolIndex = ReturnType<typeof toolIndex>

type Around = { tools: ToolIndex; loaded: Loaded; isLast: boolean; isAllLoaded: boolean }

export const turnText = (turn: GenAITurn, around: Around): TurnText | null => {
  const { tools, loaded, isLast, isAllLoaded } = around
  const own = loaded.get(turn.id)
  if (!own) return null

  const toolEntry = (call: GenAIPart): ChatEntry => {
    const result = tools.results.get(tools.keys.get(call) ?? '') ?? null
    const missing = isLast ? 'waiting' : isAllLoaded ? 'none' : 'unknown'
    return { kind: 'tool', call, result, state: result ? 'done' : missing }
  }
  const answerEntry = (part: GenAIPart): ChatEntry =>
    part.type === 'tool_call' ? toolEntry(part) : { kind: 'part', part }

  // The call before it may have made the tool call: not known until loaded.
  const isParentLoaded = !turn.parent_id || loaded.has(turn.parent_id) || isAllLoaded
  const isOrphan = (part: GenAIPart) =>
    isParentLoaded && !tools.calls.has(tools.keys.get(part) ?? '')

  const askedEntries = ({ role, parts }: GenAIMessage): ChatEntry[] => {
    const rest = parts.filter((p) => p.type !== 'tool_call_response')
    const orphans = parts.filter((p) => p.type === 'tool_call_response' && isOrphan(p))
    return [
      ...orphans.map((part) => ({ kind: 'result' as const, part })),
      ...(role === 'assistant'
        ? rest.map(answerEntry)
        : rest.length
          ? [{ kind: 'message' as const, role, parts: rest }]
          : [])
    ]
  }

  // A retry sends what the first try did.
  const isRetry = turn.link === 'retry'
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
