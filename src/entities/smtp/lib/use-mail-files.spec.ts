import { flushPromises } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import type { EventId } from '@/shared/types'
import { useMailFiles } from './use-mail-files'

const answers: Record<string, (files: { uuid: string }[]) => void> = {}
const fail = vi.fn()
vi.mock('@/shared/lib/io', () => ({
  useAttachments: () => ({
    getAttachments: (id: string) =>
      id === 'broken' ? Promise.reject(new Error('500')) : new Promise((resolve) => (answers[id] = resolve)),
    calcDownloadLink: (id: string, file: string) => `/${id}/${file}`
  })
}))
vi.mock('@/shared/lib/logger', () => ({ logger: (m: unknown) => fail(m) }))

beforeEach(() => fail.mockReset())

it('an answer for a mail no longer open is dropped', async () => {
  const id = ref('a' as EventId)
  const scope = effectScope()
  const { files } = scope.run(() => useMailFiles(id))!
  id.value = 'b' as EventId
  await flushPromises()
  answers.b([{ uuid: 'new' }])
  answers.a([{ uuid: 'old' }])
  await flushPromises()
  expect(files.value.map((f) => f.url)).toEqual(['/b/new'])
  scope.stop()
})

it('files that cannot be read: none, and the page goes on', async () => {
  const scope = effectScope()
  const { files } = scope.run(() => useMailFiles('broken' as EventId))!
  await flushPromises()
  expect(files.value).toEqual([])
  expect(fail).toHaveBeenCalledOnce()
  scope.stop()
})
