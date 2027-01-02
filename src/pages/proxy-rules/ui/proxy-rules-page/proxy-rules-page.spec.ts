import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { ProxyRule } from '@/entities/http-dump'
import { emptyProxyRule } from '../../lib'
import ProxyRulesPage from './proxy-rules-page.vue'

const captured = [
  {
    uuid: 'd1', type: 'http-dump', project: null, timestamp: 1765300000,
    payload: { host: 'api.test', request: { method: 'POST', uri: '/pay' }, response: { status_code: 429 }, proxy_rule: { rule_id: 'a', rule_name: 'Limit', action: 'respond', delay_ms: 0 } }
  },
  { uuid: 'd2', type: 'http-dump', project: null, timestamp: 1765300000, payload: { host: 'x', request: { method: 'GET', uri: '/' } } }
]

let dumps: unknown[] = captured
const answer = ref('ready')
const getAll = vi.fn()
vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { getAll } }),
  useKindList: () => ({ items: computed(() => dumps), load: computed(() => ({ state: answer.value, error: 'down' })), answer })
}))
vi.mock('@/widgets/ui', async () => ({
  SetupGuide: (await import('@/widgets/ui/setup-guide')).SetupGuide,
  SetupHelpButton: (await import('@/widgets/ui/setup-guide')).SetupHelpButton,
  PageFrame: (await import('@/widgets/ui/page-frame')).PageFrame,
  useSetupValues: () => ({ values: ref({ host: 'shop.local', proxy_port: '8080' }), resolved: ref({ off: new Set() }) })
}))

const rule = (id: string, over: Partial<ProxyRule> = {}): ProxyRule => ({
  ...emptyProxyRule(), id, name: id, position: 0, source: 'api', read_only: false, ...over
})
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }))
const yaml = rule('config-1', { read_only: true, source: 'config', name: 'From file' })

// A server that keeps the rules: what the page sends is what it lists next.
const serve = (start: ProxyRule[]) => {
  let rules = start
  const mock = vi.fn((url: string, init: RequestInit = {}) => {
    const id = decodeURIComponent(url.split('/').at(-1)!)
    const body = init.body ? JSON.parse(String(init.body)) : null
    if (url.endsWith('/order')) rules = [...rules.filter((r) => r.read_only), ...body.ids.map((x: string) => rules.find((r) => r.id === x))]
    else if (init.method === 'POST') rules = [...rules, rule('new', body)]
    else if (init.method === 'PUT') rules = rules.map((r) => (r.id === id ? { ...r, ...body } : r))
    else if (init.method === 'DELETE') rules = rules.filter((r) => r.id !== id)
    if (init.method === 'POST' || init.method === 'PUT') return url.endsWith('/order') ? json({ data: rules }) : json(rules.find((r) => r.id === (init.method === 'POST' ? 'new' : id)))
    return json({ data: rules })
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

const mountAt = async (path = '/http-dump/rules') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: { template: '<div/>' } },
      { path: '/:type(http-dump)/rules', component: ProxyRulesPage },
      { path: '/:p(.*)', component: { template: '<div/>' } }
    ]
  })
  await router.push(path)
  const w = mount(ProxyRulesPage, { global: { plugins: [router], stubs: { HttpSectionTabs: true, CodeSnippet: { props: ['code'], template: '<pre>{{ code }}</pre>' } } } })
  await flushPromises()
  return w
}
const rowNames = (w: Awaited<ReturnType<typeof mountAt>>) => w.findAll('.rule-row__name').map((x) => x.text())

type Page = Awaited<ReturnType<typeof mountAt>>
// The text a field is described by: its error, when it has one.
const noteOf = (w: Page, field: string) =>
  w.get(`[id="${w.get(field).attributes('aria-describedby')}"]`).text()
const switchOf = (w: Page, name: string) =>
  w.findAll('label').find((l) => l.text() === `Enabled: ${name}`)!.get<HTMLInputElement>('input')

describe('ProxyRulesPage', () => {
  beforeEach(() => {
    dumps = captured
    answer.value = 'ready'
    setActivePinia(createPinia())
    vi.stubGlobal('localStorage', { getItem: () => 'shop.local', setItem: vi.fn(), removeItem: vi.fn() })
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })
  afterEach(() => vi.unstubAllGlobals())

  it.each([['no rules', []], ['a rule', [rule('a')]]])('%s: nothing is called empty before the requests are here', async (_, rules) => {
    dumps = []
    answer.value = 'loading'
    serve(rules)
    const w = await mountAt()
    expect(w.find('[aria-label="Loading requests"]').exists()).toBe(true)
    expect(w.text()).not.toContain('No requests yet')
    expect(w.find('.setup-guide').exists()).toBe(false)

    answer.value = 'error'
    await flushPromises()
    await w.get('[role="alert"] button').trigger('click')
    expect(getAll).toHaveBeenCalled()

    answer.value = 'ready'
    await flushPromises()
    expect(w.text().includes('No requests yet')).toBe(rules.length > 0)
    expect(w.find('[aria-label="Loading requests"]').exists()).toBe(false)
  })

  it('«Make a rule» of a captured request opens a new rule for it', async () => {
    serve([yaml])
    const w = await mountAt('/http-dump/rules?host=api.stripe.com&method=POST&path=/v1/charges')
    const values = w.findAll('input').map((x) => x.element.value)
    expect(values).toContain('api.stripe.com')
    expect(values).toContain('/v1/charges')
  })

  it('«Make a rule» of a captured form offers its fields; a request that is gone, none', async () => {
    const rules = serve([yaml])
    const request = {
      method: 'POST', uri: '/v1/customers', query: {}, body: 'email=a%40b.c&metadata[order_id]=1001',
      headers: { 'Content-Type': ['application/x-www-form-urlencoded'] }
    }
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('/api/event/d1')) return json({ uuid: 'd1', type: 'http-dump', payload: { host: 'api.stripe.com', request } })
      return url.includes('/api/event/') ? json({}, 404) : rules(url, init)
    }))
    const w = await mountAt('/http-dump/rules?host=api.stripe.com&method=POST&path=/v1/customers&dump=d1')
    const offers = w.findAll('.mock-conditions__offer')
    expect(offers.map((x) => x.text())).toEqual(['email = a@b.c', 'metadata[order_id] = 1001'])
    await offers[0].trigger('click')
    expect(offers[0].attributes('aria-pressed')).toBe('true')

    const gone = await mountAt('/http-dump/rules?host=api.stripe.com&method=POST&path=/v1/customers&dump=d9')
    expect(gone.find('.mock-conditions__offer').exists()).toBe(false)
    expect(gone.findAll('input').map((x) => x.element.value)).toContain('/v1/customers')
  })

  it('no rules: how to send calls through the proxy, the certificate, and templates', async () => {
    serve([])
    dumps = []
    const w = await mountAt()
    const empty = w.get('[data-test="proxy-rules-empty"]')
    expect(empty.text()).toContain('No proxy rules yet')
    expect(w.findAll('.ui-seg__label').map((l) => l.text())).toEqual(['Rules', 'Setup'])
    // The guide takes the wide pane, the certificate under its code.
    await vi.dynamicImportSettled()
    await flushPromises()
    const guide = w.get('.rules-page__right [data-test="setup-guide"]')
    expect(guide.get('[data-test="setup-code"]').text()).toContain('http://localhost:8080')
    expect(guide.text()).toContain('buggregator proxy trust')
    expect(guide.get('[data-test="proxy-ca"]').attributes('href')).toMatch(/\/api\/proxy\/ca\.crt$/)
    await w.get('[data-test="proxy-template-limit"]').trigger('click')
    expect((w.get('#proxy-f-status').element as HTMLInputElement).value).toBe('429')
  })

  it.each([
    ['a captured request', captured, []],
    ['a rule', [], [rule('a')]]
  ])('%s: the certificate stays on the page, the guide behind the help button', async (_, items, stored) => {
    serve(stored)
    dumps = items
    const w = await mountAt()
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(w.find('[data-test="setup-guide"]').exists()).toBe(false)
    expect(w.find('[data-test="proxy-ca"]').exists()).toBe(true)
    expect(w.find('[data-test="setup-help-button"]').exists()).toBe(true)
  })

  it('an older server says so instead of failing; a broken one offers Retry', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response('<!doctype html>'))))
    expect((await mountAt()).find('[data-test="proxy-rules-unsupported"]').exists()).toBe(true)
    vi.stubGlobal('fetch', vi.fn(() => json({ message: 'db' }, 500)))
    const w = await mountAt()
    serve([rule('a')])
    await w.get('[data-test="proxy-rules-error"] button').trigger('click')
    await flushPromises()
    expect(rowNames(w)).toEqual(['a'])
  })

  it('yaml rules first, hits and the recent requests a rule acted on', async () => {
    serve([yaml, rule('a')])
    const w = await mountAt()
    const rows = w.findAll('[data-test="proxy-rule-row"]')
    expect(rows[0].text()).toContain('yaml')
    expect(rows[1].text()).toContain('1 hit')
    const recent = w.get('[data-test="proxy-recent"]')
    expect(recent.findAll('a').map((a) => a.attributes('href'))).toEqual(['/http-dump/d1'])
    expect(recent.text()).toMatch(/429.*POST api\.test\/pay.*Limit/s)
  })

  it('creates a rule: a wrong host stops it at the field, then it is sent and listed', async () => {
    const fetchMock = serve([])
    const w = await mountAt()
    await w.get('[data-test="proxy-new-rule"]').trigger('click')
    await w.get('#proxy-f-name').setValue('Bank')
    await w.get('#proxy-f-host').setValue('https://bank.test')
    await w.get('form').trigger('submit')
    expect(noteOf(w, '#proxy-f-host')).toContain('without scheme')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await w.get('#proxy-f-host').setValue('bank.test')
    await w.get('[data-test="proxy-action-reset"]').trigger('click')
    expect(w.find('#proxy-f-status').exists()).toBe(false)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]!.body))).toMatchObject({ name: 'Bank', host: 'bank.test', action: 'reset', status: 0, headers: {} })
    expect(rowNames(w)).toEqual(['Bank'])
    expect(w.find('[data-test="proxy-rule-editor"]').exists()).toBe(false)
  })

  it('a header set twice is not saved with one value lost', async () => {
    const fetchMock = serve([rule('a')])
    const w = await mountAt('/http-dump/rules?rule=a')
    await w.findAll('.header-rows button').at(-1)!.trigger('click')
    await w.get('[aria-label="Header 2 name"]').setValue('Content-Type')
    await w.get('form').trigger('submit')
    expect(w.get('.header-rows [role="alert"]').text()).toContain('set twice')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await w.get('[aria-label="Header 2 name"]').setValue('X-Other')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(fetchMock.mock.calls[1][1]!.method).toBe('PUT')
  })

  it('a header set twice is forgotten with its row: Pass on and back to Answer saves', async () => {
    const fetchMock = serve([rule('a')])
    const w = await mountAt('/http-dump/rules?rule=a')
    await w.findAll('.header-rows button').at(-1)!.trigger('click')
    await w.get('[aria-label="Header 2 name"]').setValue('Content-Type')
    await w.get('[data-test="proxy-action-pass"]').trigger('click')
    await w.get('[data-test="proxy-action-respond"]').trigger('click')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('PUT')
  })

  it('the server’s 422 is shown at its field and the form stays', async () => {
    const w = await (serve([]), mountAt())
    await w.get('[data-test="proxy-new-rule"]').trigger('click')
    vi.stubGlobal('fetch', vi.fn(() => json({ message: 'bad', errors: { body: 'template: oops' } }, 422)))
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(noteOf(w, '#proxy-f-body')).toContain('template: oops')
    expect(w.text()).toContain('changes are kept')
  })

  it('switches a rule off, reorders and deletes it', async () => {
    const fetchMock = serve([yaml, rule('a'), rule('b')])
    vi.stubGlobal('confirm', () => true)
    const w = await mountAt()
    await switchOf(w, 'a').setValue(false)
    await flushPromises()
    expect(switchOf(w, 'a').element.checked).toBe(false)
    await w.get('[aria-label="Move b up"]').trigger('click')
    await flushPromises()
    expect(JSON.parse(String(fetchMock.mock.calls.at(-1)![1]!.body))).toEqual({ ids: ['b', 'a'] })
    expect(rowNames(w)).toEqual(['From file', 'b', 'a'])
    await w.findAll('.rule-row__main')[1].trigger('click')
    await w.get('[data-test="proxy-rule-delete"]').trigger('click')
    await flushPromises()
    expect(rowNames(w)).toEqual(['From file', 'a'])
  })

  it('a yaml rule opens read-only and can be copied', async () => {
    serve([yaml])
    const w = await mountAt('/http-dump/rules?rule=config-1')
    expect(w.get('fieldset').attributes('disabled')).toBeDefined()
    expect(w.find('[data-test="proxy-rule-save"]').exists()).toBe(false)
    await w.get('.rule-callout--yaml button').trigger('click')
    expect((w.get('#proxy-f-name').element as HTMLInputElement).value).toBe('From file (copy)')
    expect(w.find('[data-test="proxy-rule-save"]').exists()).toBe(true)
  })

  it('a link to a deleted rule says it is gone', async () => {
    serve([rule('a')])
    const w = await mountAt('/http-dump/rules?rule=gone')
    expect(w.get('[data-test="proxy-rule-missing"]').text()).toContain('deleted')
  })

  it('Escape closes the editor', async () => {
    serve([rule('a')])
    const w = await mountAt('/http-dump/rules?rule=a')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(w.find('[data-test="proxy-rule-editor"]').exists()).toBe(false)
  })
})
