import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProfileStore } from '@/shared/stores'
import HttpExport from './http-export.vue'

const { download } = vi.hoisted(() => ({ download: vi.fn() }))
vi.mock('@/shared/lib/snapshot', () => ({ download }))

const UUID = '0193e3a1-0000-7000-8000-000000000001'

describe('HttpExport', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useProfileStore().token = 'secret'
    download.mockClear()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('downloads the server’s file with the auth header, and says it holds credentials', async () => {
    const fetchMock = vi.fn((_url: string, _init: RequestInit) => Promise.resolve(new Response('GET /')))
    vi.stubGlobal('fetch', fetchMock)
    const w = mount(HttpExport, { props: { eventId: UUID } })
    expect(w.text()).toContain('tokens, cookies and')
    await w.get('[data-test="http-export-har"]').trigger('click')
    await flushPromises()
    expect(fetchMock.mock.calls[0][0]).toContain(`/api/http-dumps/export?format=har&uuids=${UUID}`)
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ 'X-Auth-Token': 'secret' })
    expect(download).toHaveBeenCalledWith(expect.anything(), 'request-0193e3a1.har')
  })

  it('a refusal is shown, nothing is saved', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"message":"HTTP dump not found"}', { status: 404 }))))
    const w = mount(HttpExport, { props: { eventId: UUID } })
    await w.get('[data-test="http-export-http"]').trigger('click')
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toContain('HTTP dump not found')
    expect(download).not.toHaveBeenCalled()
  })
})
