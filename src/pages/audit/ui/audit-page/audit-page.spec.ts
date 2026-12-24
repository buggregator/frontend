import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { RouteName } from '@/shared/types'
import { AuditPage } from '.'

vi.mock('@/widgets/ui', async () => ({
  PageFrame: (await import('@/widgets/ui/page-frame')).PageFrame,
}))

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }))

const render = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: RouteName.Home, component: { template: '<div/>' } },
      { path: '/audit', name: RouteName.Audit, component: AuditPage },
    ],
  })
  await router.push('/audit')
  const wrapper = mount(AuditPage, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

describe('AuditPage', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.unstubAllGlobals())

  it('lists who did what: plain words for known actions, the route for others', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        json({
          data: [
            { id: 2, at: '2026-11-22T10:00:00Z', user_id: 'u', user: 'ann@example.test', action: 'DELETE /api/mocks/{id}', target: '/api/mocks/7', status: 403, ip: '10.0.0.1' },
            { id: 1, at: '2026-11-22T09:00:00Z', user_id: 'u', user: 'ann@example.test', action: 'login', target: '', status: 200, ip: '10.0.0.1' },
          ],
          next_before: 1,
        })
      )
    )
    const rows = (await render()).findAll('[data-test="audit-row"]')

    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('DELETE /api/mocks/{id}')
    expect(rows[0].text()).toContain('/api/mocks/7')
    expect(rows[0].find('.audit-page__status--failed').exists()).toBe(true)
    expect(rows[0].text()).toContain('refused')
    expect(rows[1].text()).toContain('Signed in')
    expect(rows[1].text()).toContain('done')
  })

  it('saves the whole log as a file, and says when it could not', async () => {
    const entry = (id: number) => ({ id, at: '2026-11-22T09:00:00Z', user_id: 'u', user: 'ann@example.test', action: 'login', target: '', status: 200, ip: '10.0.0.1' })
    const asked: string[] = []
    let isDown = false
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      asked.push(url.split('?')[1])
      if (isDown) return json({}, 500)
      if (url.includes('limit=100')) return json({ data: [entry(900)] })
      return json({ data: url.includes('before=') ? [entry(1)] : Array.from({ length: 500 }, (_, i) => entry(900 - i)) })
    }))
    const files: string[] = []
    vi.stubGlobal('Blob', class { constructor(parts: string[]) { files.push(parts.join('')) } })
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const page = await render()

    await page.get('[data-test="audit-save"]').trigger('click')
    // A disabled button would drop the focus.
    expect(page.get('[data-test="audit-save"]').attributes('disabled')).toBeUndefined()
    await page.get('[data-test="audit-save"]').trigger('click')
    await flushPromises()
    expect(asked).toEqual(['limit=100', 'limit=500', 'limit=500&before=401'])
    expect(click).toHaveBeenCalledTimes(1)
    expect(files[0].split('\r\n')).toHaveLength(502)

    isDown = true
    await page.get('[data-test="audit-save"]').trigger('click')
    await flushPromises()
    expect(page.get('[role="alert"]').text()).toContain('Could not save the log')
    expect(files).toHaveLength(1)
    click.mockRestore()
  })

  it('tells a person who is not an admin why there is nothing', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ message: 'only admins' }, 403)))

    expect((await render()).find('[data-test="audit-forbidden"]').exists()).toBe(true)
  })

  it('says so when nothing was recorded', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ data: [] })))

    expect((await render()).find('[data-test="audit-empty"]').exists()).toBe(true)
  })
})
