import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { MockRule } from '@/entities/mock-server'
import { openaiMock, ruleMock, stripeMock, stripeOperationsMock } from '@/entities/mock-server/mocks'
import MockServerPage from './mock-server-page.vue'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

// A small server: it adds the operations a group lacks, as the real one does.
let rules: MockRule[] = []
let refusal: { errors: Record<string, string> } | null = null
let calls: { method: string; path: string; body: Record<string, unknown> | null }[] = []
let hang = false

const server = async (url: string, init: RequestInit = {}) => {
  const path = new URL(url, 'http://h').pathname
  const method = init.method ?? 'GET'
  const body = init.body ? JSON.parse(String(init.body)) : null
  if (method !== 'GET') calls.push({ method, path, body })
  if (path.endsWith('/requests')) return json({ data: [] })
  if (path.endsWith('/services')) return json({ data: [stripeMock, openaiMock] })
  if (path.includes('/import/openapi')) {
    if (hang) {
      return new Promise<Response>((_, reject) =>
        init.signal!.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError')))
      )
    }
    if (refusal) return json({ message: 'no', ...refusal }, 422)
    const group = String(body.group ?? (body.service ? 'openapi:Stripe' : 'openapi:Billing'))
    if (path.endsWith('/operations')) {
      return json({ title: body.service ? 'Stripe API' : 'Billing', group, base_path: '', operations: stripeOperationsMock })
    }
    const wanted: string[] = body.operations ?? stripeMock.operations
    const added = wanted.filter((op) => !rules.some((r) => r.id === op)).map((op) => ruleMock(op, { group }))
    rules = [...rules, ...added]
    return json({ group, title: 'Stripe API', rules: added, skipped: [] })
  }
  if (path.startsWith('/mock/')) return json({ id: 'pi_1', amount: 5 })
  if (method === 'DELETE') {
    rules = rules.filter((r) => r.id !== decodeURIComponent(path.split('/mocks/')[1]))
    return json({ status: true })
  }
  return json({ data: rules })
}

enableAutoUnmount(afterEach)

const open = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }]
  })
  const w = mount(MockServerPage, { attachTo: document.body, global: { plugins: [router] } })
  await vi.dynamicImportSettled()
  await flushPromises()
  return w
}
type Page = Awaited<ReturnType<typeof open>>
const service = (w: Page, id: string) => w.get(`[data-test="mock-service-${id}"]`)
const button = (w: Page, text: string) => w.findAll('button').find((b) => b.text() === text)!
const press = async (w: Page, id: string) => {
  await service(w, id).trigger('click')
  await flushPromises()
}
const box = (w: Page, name: string) =>
  w.findAll<HTMLInputElement>('.mock-method-list__row input').find((i) => i.element.closest('label')!.textContent!.includes(name))!
const saveButton = (w: Page) => w.get('[data-test="mock-methods-save"]')

describe('MockServerPage: a service in one press', () => {
  beforeEach(() => {
    rules = []
    calls = []
    refusal = null
    hang = false
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    vi.stubGlobal('fetch', vi.fn(server))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('one press on an empty page: the rules are there, and where to point the app', async () => {
    const w = await open()
    await press(w, 'stripe')
    expect(calls).toEqual([{ method: 'POST', path: '/api/mocks/import/openapi', body: { service: 'stripe', add: true } }])
    expect(w.get('.mock-service-result').text()).toContain('Stripe answers here now')
    expect(w.get('.mock-service-result').text()).toContain('3 rules in group openapi:Stripe')
    expect(document.activeElement?.textContent).toContain('Stripe answers here now')
    expect(service(w, 'stripe').text()).toContain('3 rules')
    expect(w.get('.mock-group-head').text()).toContain('Stripe')
  })

  it('a test request goes to the mock and its answer shows', async () => {
    const w = await open()
    await press(w, 'stripe')
    await button(w, 'Send a test request').trigger('click')
    await flushPromises()
    expect(calls.at(-1)).toEqual({ method: 'POST', path: '/mock/v1/payment_intents', body: {} })
    expect(w.get('.mock-service-result').text()).toContain('pi_1')
    expect(button(w, 'Send again')).toBeTruthy()
  })

  it('a service that is here opens its methods; saving adds and takes off, and replaces nothing', async () => {
    rules = [ruleMock('POST /v1/customers', { body: 'edited by hand' }), ruleMock('POST /v1/payment_intents')]
    const w = await open()
    await press(w, 'stripe')
    expect(calls.map((c) => c.path)).toEqual(['/api/mocks/import/openapi/operations'])
    expect(saveButton(w).text()).toBe('No changes')
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Find a method')

    await box(w, 'List all customers').setValue(true)
    await button(w, 'Payment intents').trigger('click')
    await box(w, 'Create a PaymentIntent').setValue(false)
    expect(saveButton(w).text()).toBe('Save: add 1, take off 1')
    calls = []
    await saveButton(w).trigger('click')
    await flushPromises()

    expect(calls).toEqual([
      { method: 'DELETE', path: '/api/mocks/POST%20/v1/payment_intents', body: null },
      {
        method: 'POST',
        path: '/api/mocks/import/openapi',
        body: { service: 'stripe', group: 'openapi:Stripe', operations: ['GET /v1/customers'], add: true }
      }
    ])
    expect(rules.find((r) => r.id === 'POST /v1/customers')!.body).toBe('edited by hand')
    expect(w.get('.app-dialog').attributes('open')).toBeUndefined()
    expect(w.get('.mock-service-result').text()).toContain('2 rules')
    expect(document.activeElement?.textContent).toContain('Stripe answers here now')
    expect(w.get('.mock-group-head').text()).toContain('2 of 6 methods')
  })

  it('no way out: says so, the file of the service goes into its group with the usual methods ticked', async () => {
    refusal = { errors: { service: 'download: Get "https://raw": dial tcp: lookup raw: no such host' } }
    const w = await open()
    await press(w, 'stripe')
    expect(w.get('[role="alert"]').text()).toContain('No way out to the internet')
    refusal = null
    await button(w, 'Load the file').trigger('click')
    await flushPromises()
    await w.get('[data-test="mock-import-text"]').trigger('click')
    await w.get('#mock-i-spec').setValue('{}')
    await w.get('#mock-import-form').trigger('submit')
    await flushPromises()
    expect(calls.at(-1)!.body).toEqual({ spec: '{}', group: 'openapi:Stripe' })
    expect(saveButton(w).text()).toBe('Create 3 rules')
  })

  it('Cancel stops the download and leaves no error', async () => {
    hang = true
    const w = await open()
    await press(w, 'stripe')
    expect(w.get('.mock-service-shelf__loading').text()).toContain('Then 3 rules are made')
    await w.findAll('.mock-service-shelf__loading button')[0].trigger('click')
    await flushPromises()
    expect(w.find('.mock-service-shelf__loading').exists()).toBe(false)
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(w.find('.mock-service-result').exists()).toBe(false)
  })

  it('an API of one’s own: all of a small spec is ticked, a wrong address is said at the field', async () => {
    const w = await open()
    await service(w, 'own').trigger('click')
    refusal = { errors: { url: 'download: billing.local answered 404' } }
    await w.get('#mock-i-url').setValue('http://billing.local/openapi.json')
    await w.get('#mock-import-form').trigger('submit')
    await flushPromises()
    expect(w.get('#mock-i-url').attributes('aria-invalid')).toBe('true')

    refusal = null
    await w.get('#mock-import-form').trigger('submit')
    await flushPromises()
    expect(saveButton(w).text()).toBe('Create 6 rules')
    await saveButton(w).trigger('click')
    await flushPromises()
    expect(w.get('.mock-service-result').text()).toContain('Billing answers here now')
  })

  it('the sentence for an AI agent opens under the services', async () => {
    rules = [ruleMock('GET /a', { group: '' })]
    const w = await open()
    await button(w, 'Ask your AI agent').trigger('click')
    expect(w.get('.mock-agent-note').text()).toContain('Look which outside APIs this app calls')
  })
})
