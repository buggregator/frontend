import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { matchPath, validateRule, emptyDraft, type MockRule } from '@/entities/mock-server'
import { openaiMock, ruleMock, stripeMock, stripeOperationsMock } from '@/entities/mock-server/mocks'
import MockServerPage from './mock-server-page.vue'

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status })
// Answers that come late: the page has moved on by then (review #14270).
let rules: MockRule[] = []
let calls: { method: string; path: string; body: Record<string, unknown> | null }[] = []
let gate: Promise<void> | null = null
let gateOn = ''
let basePath = ''
const server = async (url: string, init: RequestInit = {}) => {
  const path = new URL(url, 'http://h').pathname
  const method = init.method ?? 'GET'
  const body = init.body ? JSON.parse(String(init.body)) : null
  if (method !== 'GET') calls.push({ method, path, body })
  if (gate && `${method} ${path}`.startsWith(gateOn)) await gate
  if (path.endsWith('/requests')) return json({ data: [] })
  if (path.endsWith('/services')) return json({ data: [stripeMock, openaiMock] })
  if (path.includes('/import/openapi')) {
    const group = String(body.group ?? (body.service === 'openai' ? 'openapi:OpenAI' : 'openapi:Stripe'))
    if (path.endsWith('/operations')) return json({ title: 'x', group, base_path: basePath, operations: stripeOperationsMock })
    const added = (body.operations ?? stripeMock.operations).filter((op: string) => !rules.some((r) => r.id === op)).map((op: string) => ruleMock(op, { group }))
    rules = [...rules, ...added]
    return json({ group, title: 'x', rules: added, skipped: [] })
  }
  if (method === 'DELETE') { rules = rules.filter((r) => r.id !== decodeURIComponent(path.split('/mocks/')[1])); return json({}) }
  return json({ data: rules })
}
enableAutoUnmount(afterEach)
const open = async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }] })
  const w = mount(MockServerPage, { attachTo: document.body, global: { plugins: [router] } })
  await vi.dynamicImportSettled(); await flushPromises()
  return w
}
const btn = (w: Awaited<ReturnType<typeof open>>, t: string) => w.findAll('button').find((b) => b.text() === t)!
beforeEach(() => {
  rules = []; calls = []; gate = null; basePath = ''
  setActivePinia(createPinia())
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  vi.stubGlobal('fetch', vi.fn(server))
})
afterEach(() => { vi.unstubAllGlobals(); document.body.innerHTML = '' })

it.each(['GET /api/mocks', 'GET /api/mocks/requests'])('no row of a first run while %s is not answered', async (path) => {
  let go = () => {}
  gate = new Promise((r) => (go = r)); gateOn = path
  const w = await open()
  expect(w.find('.mock-start').exists()).toBe(false)
  go(); gate = null
  await flushPromises(); await flushPromises()
  expect(w.find('.mock-start--page').exists()).toBe(true)
})

it('A: a late press keeps the rule being typed', async () => {
  const w = await open()
  let go = () => {}
  gate = new Promise((r) => (go = r)); gateOn = 'POST /api/mocks/import'
  await w.get('[data-test="mock-service-stripe"]').trigger('click')
  await btn(w, 'Write a rule by hand').trigger('click')
  await flushPromises()
  expect(w.find('.mock-page__form').exists()).toBe(true)
  go(); await flushPromises(); await flushPromises()
  expect(w.find('.mock-page__form').exists()).toBe(true)
})

it('B: closing while saving, then another service: the import goes to its own service', async () => {
  rules = [ruleMock('POST /v1/customers'), ruleMock('POST /v1/payment_intents'), ruleMock('GET /v1/account', { id: 'oa', group: 'openapi:OpenAI' })]
  const w = await open()
  await w.get('[data-test="mock-service-stripe"]').trigger('click'); await flushPromises()
  const rows = () => w.findAll<HTMLInputElement>('.mock-method-list__row input')
  const box = (n: string) => rows().find((i) => i.element.closest('label')!.textContent!.includes(n))!
  await box('List all customers').setValue(true)
  await btn(w, 'Payment intents').trigger('click')
  await box('Create a PaymentIntent').setValue(false)
  let go = () => {}
  gate = new Promise((r) => (go = r)); gateOn = 'DELETE /api/mocks'
  calls = []
  await w.get('[data-test="mock-methods-save"]').trigger('click')
  ;(w.get('.app-dialog').element as HTMLDialogElement).close()
  await flushPromises()
  await w.get('[data-test="mock-service-openai"]').trigger('click'); await flushPromises()
  go(); gate = null
  await flushPromises(); await flushPromises()
  const imp = calls.find((c) => c.path === '/api/mocks/import/openapi')!
  expect(imp.body!.service).toBe('stripe')
  expect(imp.body!.group).toBe('openapi:Stripe')
})

it('C: the address has the base path of the spec, whatever methods are ticked', async () => {
  basePath = '/v1'
  rules = [ruleMock('POST /v1/refunds', { group: 'openapi:OpenAI' })]
  const w = await open()
  await w.get('[data-test="mock-service-openai"]').trigger('click'); await flushPromises()
  await btn(w, 'Account').trigger('click')
  const box = w.findAll<HTMLInputElement>('.mock-method-list__row input').find((i) => !i.element.checked)!
  await box.setValue(true)
  await w.get('[data-test="mock-methods-save"]').trigger('click'); await flushPromises()
  expect(w.get('.mock-service-result').text()).toContain('/mock/v1')
})

it.each(['/compare/{base}...{head}', '/x/{a}{b}'])('D: %s as on the server', (path) => {
  expect(validateRule({ ...emptyDraft(), path }).path).toBeUndefined()
  expect(matchPath(path, path.replace(/\{.*\}/, 'v'))).toBe(true)
})

it('B2: closing while saving: the next close reports nothing stale', async () => {
  rules = [ruleMock('POST /v1/customers'), ruleMock('POST /v1/payment_intents')]
  const w = await open()
  await w.get('[data-test="mock-service-stripe"]').trigger('click'); await flushPromises()
  const box = (n: string) => w.findAll<HTMLInputElement>('.mock-method-list__row input').find((i) => i.element.closest('label')!.textContent!.includes(n))!
  await box('List all customers').setValue(true)
  let go = () => {}
  gate = new Promise((r) => (go = r)); gateOn = 'POST /api/mocks/import'
  await w.get('[data-test="mock-methods-save"]').trigger('click')
  ;(w.get('.app-dialog').element as HTMLDialogElement).close()
  await flushPromises()
  go(); gate = null; await flushPromises(); await flushPromises()
  expect(w.find('.mock-service-result').exists()).toBe(false)
  await w.get('[data-test="mock-service-own"]').trigger('click'); await flushPromises()
  await btn(w, 'Cancel').trigger('click'); await flushPromises()
  expect(w.find('.mock-service-result').exists()).toBe(false)
})

it('the list of services fails: says so and loads it again', async () => {
  const stub = vi.mocked(fetch).getMockImplementation()!
  vi.mocked(fetch).mockImplementation((url, init) => String(url).endsWith('/services') ? Promise.resolve(json({}, 500)) : stub(url, init))
  const w = await open()
  expect(w.get('[role="alert"]').text()).toContain('Could not load the list of services')
  vi.mocked(fetch).mockImplementation(stub)
  await btn(w, 'Try again').trigger('click'); await flushPromises()
  expect(w.find('[data-test="mock-service-stripe"]').exists()).toBe(true)
})

it('E: one press: the address is of the service pressed, not of another rule with the same ending', async () => {
  const stub = vi.mocked(fetch).getMockImplementation()!
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    if (String(url).endsWith('/import/openapi')) {
      const added = openaiMock.operations.map((op) => ruleMock(op.replace(' ', ' /v1'), { group: 'openapi:OpenAI' }))
      rules = [...rules, ...added]
      return json({ group: 'openapi:OpenAI', title: 'x', rules: added, skipped: [] })
    }
    return stub(url, init)
  })
  rules = [ruleMock('POST /openrouter/api/v1/chat/completions', { group: '' })]
  const w = await open()
  await w.get('[data-test="mock-service-openai"]').trigger('click'); await flushPromises(); await flushPromises()
  expect(w.get('.mock-service-result').text()).toContain('/mock/v1')
  expect(w.get('.mock-service-result').text()).not.toContain('/mock/openrouter')
})

it('F: a save that fails after the panel was closed is told on the page and leaves the next panel alone', async () => {
  rules = [ruleMock('POST /v1/customers'), ruleMock('POST /v1/payment_intents')]
  const w = await open()
  await w.get('[data-test="mock-service-stripe"]').trigger('click'); await flushPromises()
  const box = w.findAll<HTMLInputElement>('.mock-method-list__row input').find((i) => i.element.closest('label')!.textContent!.includes('List all customers'))!
  await box.setValue(true)
  const stub = vi.mocked(fetch).getMockImplementation()!
  let go = () => {}
  const late = new Promise<void>((r) => (go = r))
  vi.mocked(fetch).mockImplementation(async (url, init) => {
    if (String(url).endsWith('/import/openapi')) { await late; return json({ message: 'boom' }, 500) }
    return stub(url, init)
  })
  await w.get('[data-test="mock-methods-save"]').trigger('click')
  ;(w.get('.app-dialog').element as HTMLDialogElement).close(); await flushPromises()
  await w.get('[data-test="mock-service-own"]').trigger('click'); await flushPromises()
  go(); await flushPromises(); await flushPromises()
  expect(w.get('.mock-page__callout').text()).toContain('Could not save the methods of Stripe')
  expect((w.get('.app-dialog').element as HTMLDialogElement).open).toBe(true)
  expect(w.get('.app-dialog').text()).not.toContain('boom')
})
