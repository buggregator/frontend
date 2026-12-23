import { describe, expect, it } from 'vitest'
import { genaiCallMock, genaiCallsMock } from '../mocks'
import { textLength, conversationOf, toolNamesOf } from './conversation'

describe('conversationOf', () => {
  it('keeps the system prompt and the last two messages, the rest behind a button', () => {
    const view = conversationOf(genaiCallMock)
    expect(view.system.map((m) => m.role)).toEqual(['system'])
    expect(view.earlier).toHaveLength(genaiCallMock.messages.length - 3)
    expect(view.recent).toEqual(genaiCallMock.messages.slice(-2))
    expect(view.recorded).toBe(true)
  })

  it('one earlier message is shown, not hidden behind a button for one', () => {
    const messages = genaiCallMock.messages.slice(0, 4)
    const view = conversationOf({ ...genaiCallMock, messages })
    expect(view.earlier).toEqual([])
    expect(view.recent).toHaveLength(3)
  })

  it('a span without messages was not recorded', () => {
    const bare = genaiCallsMock.find((c) => !c.messages.length && !c.output.length)!
    expect(conversationOf(bare).recorded).toBe(false)
  })
})

describe('toolNamesOf', () => {
  it('names a result by the call it answers', () => {
    expect(toolNamesOf(genaiCallMock)).toMatchObject({ toolu_01: 'get_order', toolu_04: 'send_reply' })
  })
})

describe('textLength', () => {
  it('counts the characters of the text parts', () => {
    expect(textLength({ role: 'user', parts: [{ type: 'text', content: 'abc' }, { type: 'blob' }] })).toBe(3)
  })
})
