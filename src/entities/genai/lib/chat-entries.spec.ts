import { describe, expect, it } from 'vitest'
import { genaiChatOf, genaiSupportChat } from '../mocks'
import type { GenAIPart } from '../types'
import { toolIndex, turnText, type ChatEntry } from './chat-entries'
import { chatBlocks, chatTree, turnsOf } from './chat-outline'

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
const sends = (...parts: GenAIPart[]) => [{ role: 'tool', parts }]
// What stands on screen with these branches open, call by call.
const onScreen = ({ chat, messages }: Chat, picked: Record<string, string> = {}) => {
  const loaded = new Map(messages.map((m) => [m.call_id, m]))
  const tree = chatTree(chat.turns)
  const shown = chatBlocks(tree, { picked, expanded: [], openCall: '' }).flatMap(turnsOf)
  const tools = toolIndex(chat.turns, loaded, shown)
  return Object.fromEntries(shown.map((t) => {
    const text = turnText(t, { tools, loaded, isAllLoaded: true, isLast: false, isApart: tree.apart.has(t.id) })
    return [t.id, [...brief(text?.asked), ...brief(text?.answer)]]
  }))
}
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

  it('a tool call further back that is not loaded: its result waits for it', () => {
    const chat = (says: GenAIPart[]) => genaiChatOf('a', [
      { id: 'a', at: 0, link: 'first', says },
      { id: 'b', at: 1, parent_id: 'a' },
      { id: 'c', at: 2, parent_id: 'b', asks: sends(result('LATE', 't1')) }
    ])
    const made = chat([call('find', 't1')])
    expect(brief(textsOf(made, ['b', 'c']).c?.asked)).toEqual([])
    expect(brief(textsOf(made).a?.answer)).toEqual(['find:done "LATE"'])
    expect(brief(textsOf(chat([])).c?.asked)).toEqual(['result'])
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

  it('a fork at a tool call: each branch shows its own result', () => {
    const chat = genaiChatOf('a', [
      { id: 'a', at: 0, link: 'first', says: [call('find', 't1')] },
      { id: 'b', at: 1, parent_id: 'a', asks: sends(result('OLD', 't1')) },
      { id: 'c', at: 2, parent_id: 'a', link: 'fork', asks: sends(result('NEW', 't1')) }
    ])
    expect(onScreen(chat)).toEqual({ a: ['find:done "NEW"'], c: [] })
    expect(onScreen(chat, { a: 'b' })).toEqual({ a: ['find:done "OLD"'], b: [] })
  })

  it('an id used again in every answer: each tool call has its own result', () => {
    const chat = genaiChatOf('a', [
      { id: 'a', at: 0, link: 'first', says: [call('find', 'call_0')] },
      { id: 'b', at: 1, parent_id: 'a', asks: sends(result('ONE', 'call_0')), says: [call('find', 'call_0')] },
      { id: 'c', at: 2, parent_id: 'b', asks: sends(result('TWO', 'call_0')) }
    ])
    expect(onScreen(chat)).toEqual({ a: ['find:done "ONE"'], b: ['find:done "TWO"'], c: [] })
  })

  it('a second, different result of one tool call is not hidden', () => {
    const chat = genaiChatOf('a', [
      { id: 'a', at: 0, link: 'first', says: [call('find', 't1')] },
      { id: 'b', at: 1, parent_id: 'a', asks: sends(result('running', 't1')) },
      { id: 'c', at: 2, parent_id: 'b', asks: sends(result('running', 't1')) },
      { id: 'd', at: 3, parent_id: 'c', asks: sends(result('ready', 't1')) }
    ])
    expect(onScreen(chat)).toEqual({ a: ['find:done "running"'], b: [], c: [], d: ['result'] })
  })

  it('a retry with a way of its own shows what it sent', () => {
    const asks = [{ role: 'user', parts: [{ type: 'text', content: 'Go' }] }]
    const chat = genaiChatOf('a', [
      { id: 'a', at: 0, link: 'first' },
      { id: 'b', at: 1, parent_id: 'a', prompt: 'Go', asks },
      { id: 'd', at: 2, parent_id: 'a', prompt: 'Go', link: 'retry', asks },
      { id: 'c', at: 3, parent_id: 'b' },
      { id: 'e', at: 4, parent_id: 'd' }
    ])
    expect(onScreen(chat)).toEqual({ a: [], d: ['user: Go'], e: [] })
  })
})
