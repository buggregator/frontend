import type { GenAICallDetail, GenAIMessage } from '../types'

const RECENT = 2

// What was sent, for reading: the system prompt, the last messages, and the
// history before them, which every call sends again.
export const conversationOf = (call: Pick<GenAICallDetail, 'messages' | 'output'>) => {
  const rest = [...call.messages]
  const system: GenAIMessage[] = []
  while (rest[0]?.role === 'system') system.push(rest.shift()!)
  const hidden = rest.length - RECENT
  // One message is as short to show as the button that hides it.
  const cut = hidden > 1 ? hidden : 0
  return {
    recorded: call.messages.length + call.output.length > 0,
    system,
    earlier: rest.slice(0, cut),
    recent: rest.slice(cut)
  }
}

// A tool's result carries only the id of its call.
export const toolNamesOf = (call: Pick<GenAICallDetail, 'messages' | 'output'>) => {
  const names: Record<string, string> = {}
  for (const message of [...call.messages, ...call.output]) {
    for (const part of message.parts) {
      if (part.type === 'tool_call' && part.id && part.name) names[part.id] = part.name
    }
  }
  return names
}

export const textLength = (message: GenAIMessage) =>
  message.parts.reduce((n, p) => n + (p.type === 'text' ? (p.content?.length ?? 0) : 0), 0)
