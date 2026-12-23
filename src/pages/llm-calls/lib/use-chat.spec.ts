import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { GenAILoadError } from '@/entities/genai'
import { useChat } from './use-chat'

const chat = vi.fn()
const chatMessages = vi.fn()
vi.mock('@/entities/genai', async (original) => ({
  ...(await original<object>()),
  useGenAIApi: () => ({ chat, chatMessages })
}))

const turn = (n: number, patch: object = {}) => ({ id: `t${n}`, chat_id: 'c', answer: '', ...patch })
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i)
const serve = (size: number, patches: Record<number, object> = {}, id = 'c') => {
  chat.mockImplementation(async () => ({ id, turns: range(0, size).map((n) => turn(n, patches[n])) }))
  chatMessages.mockImplementation(async (_id: string, offset: number, limit: number) =>
    range(offset, Math.min(size, offset + limit)).map((n) => ({ call_id: `t${n}`, ...patches[n] }))
  )
}
const setup = async (id = 'c') => {
  const chatId = ref(id)
  const api = effectScope().run(() => useChat(chatId))!
  await flushPromises()
  return { chatId, ...api }
}
const offsets = () => chatMessages.mock.calls.map(([, offset]) => offset)

beforeEach(() => {
  chat.mockReset()
  chatMessages.mockReset()
  serve(120)
})

describe('useChat', () => {
  it('all calls at once, their messages only where they are read, once', async () => {
    const { chat: open, messages, ensure } = await setup()
    expect(open.value?.turns).toHaveLength(120)
    expect(chatMessages).not.toHaveBeenCalled()
    await Promise.all([ensure(['t60', 't61']), ensure(['t62'])])
    await ensure(['t70'])
    expect(offsets()).toEqual([50])
    // One more than the page: it has the results of the last tool calls.
    expect([messages.value.has('t49'), messages.value.has('t50'), messages.value.has('t100')]).toEqual([false, true, true])
  })

  it('a page that failed is said, and asked for again', async () => {
    const { textError, messages, ensure } = await setup()
    chatMessages.mockRejectedValueOnce(new Error('locked'))
    await ensure(['t1'])
    expect([textError.value, messages.value.size]).toEqual(['locked', 0])
    await ensure(['t1'])
    expect([textError.value, messages.value.has('t1')]).toEqual(['', true])
  })

  it('a call deleted between two answers is not asked for again and again', async () => {
    const { ensure } = await setup()
    chatMessages.mockResolvedValue([])
    await ensure(['t1'])
    await ensure(['t1'])
    expect(chatMessages).toHaveBeenCalledTimes(1)
  })

  it('live: new calls are named, and a call that changed is read again', async () => {
    const { newIds, messages, ensure, refresh } = await setup()
    await ensure(['t1'])
    serve(121, { 1: { answer: 'later' } })
    await refresh()
    expect(newIds.value).toEqual(['t120'])
    expect(offsets()).toEqual([0, 0])
    expect(messages.value.get('t1')).toMatchObject({ answer: 'later' })
  })

  it('live: calls that shift the pages while one loads are not left empty', async () => {
    const { messages, ensure, refresh } = await setup()
    let answer!: (v: unknown) => void
    chatMessages.mockReturnValueOnce(new Promise((r) => (answer = r)))
    const loading = ensure(['t49'])
    // Three late calls before the others.
    const ids = ['x0', 'x1', 'x2', ...range(0, 120).map((n) => `t${n}`)]
    chat.mockImplementation(async () => ({ id: 'c', turns: ids.map((id) => ({ ...turn(0), id })) }))
    const page = (offset: number, limit: number) =>
      ids.slice(offset, offset + limit).map((id) => ({ call_id: id, text: id }))
    chatMessages.mockImplementation(async (_id: string, offset: number, limit: number) => page(offset, limit))
    await refresh()
    answer(page(0, 51))
    await loading
    expect(messages.value.get('t49')).toEqual({ call_id: 't49', text: 't49' })
  })

  it('live: a notice of another chat draws nothing again', async () => {
    const { chat: open, refresh } = await setup()
    const before = open.value
    await refresh()
    expect(chat).toHaveBeenCalledTimes(2)
    expect(open.value).toBe(before)
  })

  it('live: only the id of the chat changed: nothing is read again', async () => {
    const { chatId, chat: open, ensure, refresh } = await setup()
    await ensure(['t1'])
    serve(120, Object.fromEntries(range(0, 120).map((n) => [n, { chat_id: 'other' }])), 'other')
    await refresh()
    expect(open.value?.id).toBe('other')
    chatId.value = 'other'
    await flushPromises()
    expect([chat.mock.calls.length, chatMessages.mock.calls.length]).toEqual([2, 1])
  })

  it('another chat: the one before leaves nothing behind', async () => {
    const { chatId, messages, ensure, state } = await setup()
    let late!: (v: unknown) => void
    chatMessages.mockReturnValueOnce(new Promise((r) => (late = r)))
    ensure(['t1'])
    chatId.value = 'next'
    await nextTick()
    late([{ call_id: 't1' }])
    await flushPromises()
    expect([state.value, messages.value.size]).toEqual(['ready', 0])
  })

  it('live: deleted elsewhere is said; another failure keeps the chat', async () => {
    const { state, isDeleted, refresh } = await setup()
    chat.mockRejectedValueOnce(new Error('x'))
    await refresh()
    expect(state.value).toBe('ready')
    chat.mockRejectedValueOnce(new GenAILoadError(404))
    await refresh()
    expect([state.value, isDeleted.value]).toEqual(['error', true])
  })
})
