import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProfileStore } from '@/shared/stores'
import HttpSave from './http-save.vue'

const { download } = vi.hoisted(() => ({ download: vi.fn() }))
vi.mock('@/shared/lib/snapshot', () => ({ download }))

const UUID = '0193e3a1-0000-7000-8000-000000000001'

const pick = async (name: string) => {
  const w = mount(HttpSave, { props: { eventId: UUID }, attachTo: document.body })
  await w.get('[data-test="http-save"]').trigger('click')
  const item = await vi.waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((el) => el.textContent?.includes(name))
    expect(found).toBeTruthy()
    return found!
  })
  item.click()
  await flushPromises()
  return w
}

describe('HttpSave', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    setActivePinia(createPinia())
    useProfileStore().token = 'secret'
    download.mockClear()
  })
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('downloads the server’s file with the auth header', async () => {
    const fetchMock = vi.fn((_url: string, _init: RequestInit) => Promise.resolve(new Response('GET /')))
    vi.stubGlobal('fetch', fetchMock)
    const w = await pick('HAR')
    expect(fetchMock.mock.calls[0][0]).toContain(`/api/http-dumps/export?format=har&uuids=${UUID}`)
    expect(fetchMock.mock.calls[0][1].headers).toEqual({ 'X-Auth-Token': 'secret' })
    expect(download).toHaveBeenCalledWith(expect.anything(), 'request-0193e3a1.har')
    w.unmount()
  })

  it('a refusal is shown, nothing is saved', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('{"message":"HTTP dump not found"}', { status: 404 }))))
    const w = await pick('.http file')
    expect(w.get('[role="alert"]').text()).toContain('HTTP dump not found')
    expect(download).not.toHaveBeenCalled()
    w.unmount()
  })
})
