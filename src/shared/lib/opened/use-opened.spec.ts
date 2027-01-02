import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { effectScope, ref } from 'vue'
import { ApiError } from '../api-request'
import { useOpened } from './use-opened'

type Answer = { id: string; n: number }
const setup = (first = 'a', isSame?: (d: Answer, id: string) => boolean) => {
  const waiting: { id: string; answer: (n: number) => void; fail: (status: number) => void }[] = []
  const id = ref(first)
  const ask = (wanted: string) =>
    new Promise<Answer>((resolve, reject) => {
      waiting.push({
        id: wanted, answer: (n) => resolve({ id: wanted, n }), fail: (status) => reject(new ApiError('gone', status))
      })
    })
  const opened = effectScope().run(() => useOpened(id, ask, { isSame }))!
  return { id, opened, waiting }
}

it('away and back: the older answer does not land over the newer one', async () => {
  const { id, opened, waiting } = setup()
  id.value = 'b'
  await flushPromises()
  id.value = 'a'
  await flushPromises()
  const [old, , fresh] = waiting
  fresh.answer(2)
  await flushPromises()
  old.answer(1)
  await flushPromises()
  expect(opened.detail.value?.n).toBe(2)
})

it('«Try again» beside a refresh: an old «not found» does not close what came after it', async () => {
  const { opened, waiting } = setup()
  waiting[0].answer(1)
  await flushPromises()
  opened.refresh()
  opened.load()
  waiting[2].answer(3)
  await flushPromises()
  waiting[1].fail(404)
  await flushPromises()
  expect(opened.detail.value?.n).toBe(3)
  expect(opened.state.value).toBe('ready')
})

it('a refresh that fails leaves what is on screen; «not found» closes it', async () => {
  const { opened, waiting } = setup()
  waiting[0].answer(1)
  await flushPromises()
  opened.refresh()
  waiting[1].fail(500)
  await flushPromises()
  expect(opened.detail.value?.n).toBe(1)
  opened.refresh()
  waiting[2].fail(404)
  await flushPromises()
  expect(opened.isDeleted.value).toBe(true)
  expect(opened.detail.value).toBeNull()
})

it('the same thing under another id stays on screen while it is read again', async () => {
  const { id, opened, waiting } = setup('a', () => true)
  waiting[0].answer(1)
  await flushPromises()
  id.value = 'b'
  await flushPromises()
  expect(opened.detail.value?.n).toBe(1)
  waiting[1].answer(2)
  await flushPromises()
  expect(opened.detail.value).toEqual({ id: 'b', n: 2 })
})
