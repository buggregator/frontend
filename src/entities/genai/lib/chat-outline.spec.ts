import { describe, expect, it } from 'vitest'
import { genaiChatOf, genaiForkedChat, genaiSupportChat } from '../mocks'
import type { GenAITurn } from '../types'
import { chatBlocks, chatTree, type ChatChoice } from './chat-outline'

const NOTHING: ChatChoice = { picked: {}, expanded: [], openCall: '' }
const outline = (turns: GenAITurn[], choice: Partial<ChatChoice> = {}) =>
  chatBlocks(chatTree(turns), { ...NOTHING, ...choice })
// A block as a word: a call's id, the rest by its kind.
const words = (turns: GenAITurn[], choice: Partial<ChatChoice> = {}) =>
  outline(turns, choice).map((b) => {
    if (b.kind === 'tries') return `tries:${b.turns.map((t) => t.id).join('+')}`
    if (b.kind === 'fork') return `fork@${b.at}:${b.branches.map((x) => x.calls).join('|')}`
    return b.kind === 'turn' ? b.id : b.kind
  })
const chat = (...steps: Partial<GenAITurn>[]) =>
  genaiChatOf('c', steps.map((s, at) => ({ at, ...s }) as { id: string; at: number })).chat.turns

describe('chatBlocks', () => {
  it('one conversation: its calls by time, a retry names the call it repeats', () => {
    const { turns } = genaiSupportChat.chat
    expect(words(turns)).toEqual(['s1', 's2', 's3', 's4', 's5'])
    expect(Object.fromEntries(chatTree(turns).retryOf)).toEqual({ s3: 2, s5: 4 })
  })

  it('a fork: the branch with the latest call, until another is picked', () => {
    const { turns } = genaiForkedChat.chat
    expect(words(turns)).toEqual(['f1', 'f2', 'fork@2:1|2', 'f4', 'f5'])
    expect(words(turns, { picked: { f2: 'f3' } })).toEqual(['f1', 'f2', 'fork@2:1|2', 'f3'])
    expect(chatTree(turns).places.get('f5')).toEqual([{ fork: 'f2', branch: 'f4', number: 2 }])
  })

  it('a fork inside a branch', () => {
    const turns = [
      ...genaiForkedChat.chat.turns,
      ...chat({ id: 'f6', parent_id: 'f4', link: 'fork', prompt: 'No title.' })
    ]
    expect(words(turns)).toEqual(['f1', 'f2', 'fork@2:1|3', 'f4', 'fork@4:1|1', 'f6'])
    expect(chatTree(turns).places.get('f6')?.map((p) => p.branch)).toEqual(['f4', 'f6'])
  })

  it('a retry stays in the branch of the request it repeats', () => {
    const turns = chat(
      { id: 'a', link: 'first' },
      { id: 'b', parent_id: 'a', prompt: 'one', error: 'x' },
      { id: 'c', parent_id: 'a', prompt: 'two', link: 'fork' },
      { id: 'd', parent_id: 'a', prompt: 'one', link: 'retry' }
    )
    expect(words(turns)).toEqual(['a', 'fork@1:2|1', 'b', 'd'])
    expect(chatTree(turns).retryOf.get('d')).toBe(2)
  })

  it('a request and its retry both went on: two branches, all calls there', () => {
    const turns = chat(
      { id: 'a', link: 'first' },
      { id: 'b', parent_id: 'a', prompt: 'one' },
      { id: 'd', parent_id: 'a', prompt: 'one', link: 'retry' },
      { id: 'c', parent_id: 'b' },
      { id: 'e', parent_id: 'd' }
    )
    expect(words(turns)).toEqual(['a', 'fork@1:2|2', 'd', 'e'])
    expect(words(turns, { picked: { a: 'b' } })).toEqual(['a', 'fork@1:2|2', 'b', 'c'])
    expect(chatTree(turns).retryOf.get('d')).toBe(2)
  })

  it('the first request and its retry both went on: one after the other', () => {
    const turns = chat(
      { id: 'a', link: 'first' },
      { id: 'b', link: 'retry' },
      { id: 'c', parent_id: 'a' },
      { id: 'd', parent_id: 'b' }
    )
    expect(words(turns)).toEqual(['a', 'c', 'history', 'b', 'd'])
    expect(outline(turns)[2]).toMatchObject({ retryOf: 1 })
  })

  it('the first continuation was deleted: no choice of one', () => {
    expect(words(chat({ id: 'a', link: 'first' }, { id: 'b', parent_id: 'a', link: 'fork' }))).toEqual(['a', 'b'])
  })

  it('two histories under one conversation id do not mix', () => {
    const turns = chat(
      { id: 'a', link: 'first' },
      { id: 'title', link: 'first' },
      { id: 'b', parent_id: 'a' },
      { id: 'c', parent_id: 'b' }
    )
    expect(words(turns)).toEqual(['a', 'b', 'c', 'history', 'title'])
  })

  it('spans without a history follow each other', () => {
    expect(words(chat({ id: 'a', link: 'first' }, { id: 'b' }, { id: 'c' }))).toEqual(['a', 'b', 'c'])
  })
})

describe('failed tries', () => {
  const failed = { error: 'Limit', status_code: 429, link: 'retry' as const, parent_id: 'a' }
  const tries = (n: number) => [
    { ...failed, id: 't1', link: 'next' as const },
    ...Array.from({ length: n - 1 }, (_, i) => ({ ...failed, id: `t${i + 2}` }))
  ]
  const first = { id: 'a', link: 'first' as const }
  const done = { id: 'z', parent_id: 'a', link: 'retry' as const }

  it('three or more are one line; two are not', () => {
    expect(words(chat(first, ...tries(3), done))).toEqual(['a', 'tries:t1+t2+t3', 'z'])
    expect(words(chat(first, ...tries(2), done))).toEqual(['a', 't1', 't2', 'z'])
  })

  it('all of them are shown when one is opened, or asked for', () => {
    const each = ['a', 't1', 't2', 't3', 'z']
    expect(words(chat(first, ...tries(3), done), { openCall: 't2' })).toEqual(each)
    expect(words(chat(first, ...tries(3), done), { expanded: ['t1'] })).toEqual(each)
  })

  it('another error, or an answer cut off, is not the same failure', () => {
    const other = { ...failed, id: 'o', status_code: 529 }
    expect(words(chat(first, ...tries(2), other))).toEqual(['a', 't1', 't2', 'o'])
    expect(words(chat(first, ...tries(2), { ...failed, id: 'o', answer: 'half' }))).toEqual(['a', 't1', 't2', 'o'])
  })
})
