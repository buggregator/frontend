import { describe, expect, it } from 'vitest'
import { genaiChatOf, genaiSupportChat } from '../mocks'
import type { GenAIPart } from '../types'
import { toolIndex, turnText, type ChatEntry } from './chat-entries'

type Chat = ReturnType<typeof genaiChatOf>
const textsOf = ({ chat, messages }: Chat, only?: string[]) => {
  const loaded = new Map(messages.filter((m) => !only || only.includes(m.call_id)).map((m) => [m.call_id, m]))
  const tools = toolIndex(chat.turns, loaded)
  const isAllLoaded = loaded.size === chat.turns.length
  return Object.fromEntries(
    chat.turns.map((t) => [t.id, turnText(t, { tools, loaded, isAllLoaded, isLast: t === chat.turns.at(-1) })])
  )
}
const brief = (entries: ChatEntry[] = []) =>
  entries.map((e) => {
    if (e.kind === 'tool') return `${e.call.name}:${e.state}${e.result ? ` ${JSON.stringify(e.result.response)}` : ''}`
    if (e.kind === 'message') return `${e.role}: ${e.parts[0].content}`
    return e.kind === 'result' ? 'result' : e.part.type
  })

const call = (name: string, id = ''): GenAIPart => ({ type: 'tool_call', id, name, arguments: {} })
const result = (response: unknown, id = ''): GenAIPart => ({ type: 'tool_call_response', id, response })
const two = (says: GenAIPart[], back: GenAIPart[]) =>
  genaiChatOf('c', [
    { id: 'a', at: 0, link: 'first', says },
    { id: 'b', at: 1, parent_id: 'a', asks: [{ role: 'tool', parts: back }] }
  ])

describe('turnText', () => {
  it('a result stands at its tool call and is not shown again', () => {
    const texts = textsOf(genaiSupportChat)
    expect(brief(texts.s1?.answer)).toEqual(['reasoning', 'find_order:done {"status":"shipped"}'])
    expect(texts.s2?.asked).toEqual([])
  })

  it('a retry does not repeat what the first try sent', () => {
    const texts = textsOf(genaiSupportChat)
    expect(brief(texts.s4?.asked)).toEqual(['user: Can they leave it with my neighbour?'])
    expect(texts.s5?.asked).toEqual([])
  })

  it('a call that is not loaded has no text yet', () => {
    expect(textsOf(genaiSupportChat, ['s1']).s3).toBeNull()
  })

  it('no result: may still come, not loaded, or not there', () => {
    const chat = (n: number) => genaiChatOf('c', [
      { id: 'a', at: 0, link: 'first' as const, says: [call('find', 'x')] },
      { id: 'b', at: 1, parent_id: 'a' }
    ].slice(0, n))
    expect(brief(textsOf(chat(1)).a?.answer)).toEqual(['find:waiting'])
    expect(brief(textsOf(chat(2), ['a']).a?.answer)).toEqual(['find:unknown'])
    expect(brief(textsOf(chat(2)).a?.answer)).toEqual(['find:none'])
  })

  it('without ids the results come in the order of the calls', () => {
    const texts = textsOf(two([call('one'), call('two')], [result(1), result(2)]))
    expect(brief(texts.a?.answer)).toEqual(['one:done 1', 'two:done 2'])
    expect(texts.b?.asked).toEqual([])
  })

  it('a result of an unknown call has a box of its own, once that is certain', () => {
    const chat = two([], [result('late', 'gone')])
    expect(brief(textsOf(chat).b?.asked)).toEqual(['result'])
    expect(textsOf(chat, ['b']).b?.asked).toEqual([])
  })

  it('old answers sent along are part of the text, with their tools', () => {
    const chat = genaiChatOf('c', [{
      id: 'a', at: 0, link: 'first', asks: [
        { role: 'user', parts: [{ type: 'text', content: 'Hi' }] },
        { role: 'assistant', parts: [call('find')] },
        { role: 'tool', parts: [result(7)] }
      ]
    }])
    expect(brief(textsOf(chat).a?.asked)).toEqual(['user: Hi', 'find:done 7'])
  })
})
