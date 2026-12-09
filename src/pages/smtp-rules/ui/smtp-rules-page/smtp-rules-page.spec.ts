import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, h, type Slots } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { emptyRule, type SmtpRule } from '@/entities/smtp'
import SmtpRulesPage from './smtp-rules-page.vue'

const mails = [
  { uuid: 'm1', type: 'smtp', project: null, timestamp: 1765300000, payload: { subject: 'Reset', to: [{ email: 'j@x' }], rejected: { stage: 'data', action: 'reply', code: 451, rule_id: 'a', rule_name: 'flaky' } } },
  { uuid: 'm2', type: 'smtp', project: null, timestamp: 1765300000, payload: { subject: 'Fine', to: [{ email: 'k@x' }] } }
]

vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { items: computed(() => mails) } })
}))

vi.mock('@/widgets/ui', () => ({
  LayoutBase: { name: 'LayoutBase', setup: (_: unknown, { slots }: { slots: Slots }) => () => h('div', [slots.header?.(), slots.default?.()]) },
  LayoutSidebar: { name: 'LayoutSidebar', render: () => h('nav') }
}))

const rule = (id: string, over: Partial<SmtpRule> = {}): SmtpRule => ({
  ...emptyRule(), id, name: id, position: 0, source: 'api', read_only: false, ...over
})

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }))

const mountAt = async (path: string, list: () => Promise<Response>) => {
  vi.stubGlobal('fetch', vi.fn(list))
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: { template: '<div/>' } },
      { path: '/:type(smtp)/rules', component: SmtpRulesPage },
      { path: '/:p(.*)', component: { template: '<div/>' } }
    ]
  })
  await router.push(path)
  const w = mount(SmtpRulesPage, { global: { plugins: [router], stubs: { SmtpSectionTabs: true } } })
  await flushPromises()
  return w
}

describe('SmtpRulesPage (#531, design A)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('no rules: says the server accepts every mail and offers four templates', async () => {
    const w = await mountAt('/smtp/rules', () => json({ data: [] }))
    const empty = w.get('[data-test="smtp-rules-empty"]')
    expect(empty.text()).toContain('accepts every mail')
    expect(empty.findAll('.smtp-rules__template')).toHaveLength(4)
    expect(empty.classes()).toContain('status-panel')
    await w.get('[data-test="smtp-template-mailbox-full"]').trigger('click')
    expect(w.get('[data-test="smtp-rule-editor"]').text()).toContain('New rule')
    expect((w.get('input[placeholder="4.2.2"]').element as HTMLInputElement).value).toBe('4.2.2')
  })

  it('a failed load shows an error with Retry', async () => {
    const w = await mountAt('/smtp/rules', () => Promise.reject(new TypeError('down')))
    const error = w.get('[data-test="smtp-rules-error"]')
    expect(error.attributes('role')).toBe('alert')
    expect(error.text()).toContain('Could not load the SMTP rules')
    vi.stubGlobal('fetch', vi.fn(() => json({ data: [] })))
    await error.get('button').trigger('click')
    await flushPromises()
    expect(w.find('[data-test="smtp-rules-empty"]').exists()).toBe(true)
  })

  it('an older server without SMTP rules says so', async () => {
    const w = await mountAt('/smtp/rules', () => json({ message: 'nope' }, 404))
    expect(w.find('[data-test="smtp-rules-unsupported"]').exists()).toBe(true)
  })

  it('lists yaml rules first, counts hits from the stored mails and shows recent replies', async () => {
    const w = await mountAt('/smtp/rules', () => json({ data: [rule('config-1', { read_only: true, source: 'config' }), rule('a')] }))
    const rows = w.findAll('[data-test="smtp-rule-row"]')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('yaml')
    expect(rows[1].text()).toContain('1 hit')
    expect(w.get('[data-test="smtp-recent-replies"]').text()).toContain('Reset')
  })

  it('?from_mail opens a new rule prefilled from the mail', async () => {
    const w = await mountAt('/smtp/rules?from_mail=u1&subject=Order%20shipped&from=orders%40shop&to=kim%40full', () => json({ data: [rule('a')] }))
    const editor = w.get('[data-test="smtp-rule-editor"]')
    expect(editor.text()).toContain('New rule from mail')
    expect(editor.get('[data-test="smtp-made-from"]').text()).toContain('Order shipped')
    const values = editor.findAll('[data-test="smtp-condition"] input').map((i) => (i.element as HTMLInputElement).value)
    expect(values).toEqual(['orders@shop', 'kim@full'])
    expect(editor.get<HTMLInputElement>('[data-test="smtp-stage-rcpt"] input').element.checked).toBe(true)
  })

  it('?rule=<id> opens that rule', async () => {
    const w = await mountAt('/smtp/rules?rule=b', () => json({ data: [rule('a'), rule('b')] }))
    expect(w.get('[data-test="smtp-rule-editor"]').text()).toContain('Edit rule #2')
  })
})
