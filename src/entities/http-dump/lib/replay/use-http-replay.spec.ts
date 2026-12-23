import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { HttpDump } from '../../types'
import { useHttpReplay } from './use-http-replay'

const payload = {
  proxy: true, url: 'https://api.test/x', request: { method: 'GET', uri: '/x', headers: {}, body: '', query: {} }
} as unknown as HttpDump

const answer = (status: number) =>
  new Response(JSON.stringify({ message: 'old', uuid: 'n', status_code: 200, headers: {}, body: '', duration_ms: 1 }), { status })

describe('useHttpReplay: the form is closed and opened while a request is out', () => {
  let finish: ((r: Response) => void)[] = []
  beforeEach(() => {
    setActivePinia(createPinia())
    finish = []
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => finish.push(resolve))))
  })
  afterEach(() => vi.unstubAllGlobals())

  it.each([200, 500])('a late %d of the old form does not show in the new one', async (status) => {
    const r = useHttpReplay('u', payload)
    const sent = r.send()
    r.reset()
    expect(r.sending.value).toBe(false)
    finish[0](answer(status))
    await sent
    expect(r.result.value).toBeNull()
    expect(r.error.value).toBe('')
  })

  it('nor does it end the sending of the new one', async () => {
    const r = useHttpReplay('u', payload)
    const old = r.send()
    r.reset()
    const next = r.send()
    finish[0](answer(200))
    await old
    expect(r.sending.value).toBe(true)
    finish[1](answer(200))
    expect(await next).toBe(true)
    expect(r.result.value?.uuid).toBe('n')
  })
})
