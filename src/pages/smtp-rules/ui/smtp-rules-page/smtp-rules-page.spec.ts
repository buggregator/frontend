import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { emptyRule, type SmtpRule } from '@/entities/smtp'
import SmtpRulesPage from './smtp-rules-page.vue'

const mails = [
  { uuid: 'm1', type: 'smtp', project: null, timestamp: 1765300000, payload: { subject: 'Reset', to: [{ email: 'j@x' }], rejected: { stage: 'data', action: 'reply', code: 451, rule_id: 'a', rule_name: 'flaky' } } },
  { uuid: 'm2', type: 'smtp', project: null, timestamp: 1765300000, payload: { subject: 'Fine', to: [{ email: 'k@x' }] } }
]

const answer = ref('ready')
const stored = ref(mails)
const getAll = vi.fn()
vi.mock('@/shared/lib/use-events', () => ({
  useEvents: () => ({ events: { getAll } }),
  useKindList: () => ({ items: computed(() => stored.value), load: computed(() => ({ state: answer.value, error: 'down' })), answer })
}))

vi.mock('@/widgets/ui', async () => ({
  PageFrame: (await import('@/widgets/ui/page-frame')).PageFrame,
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
    answer.value = 'ready'
    stored.value = mails
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  })

  afterEach(() => vi.unstubAllGlobals())

  it('no rules: says the server accepts every mail and offers four templates', async () => {
    const w = await mountAt('/smtp/rules', () => json({ data: [] }))
    const empty = w.get('[data-test="smtp-rules-empty"]')
    expect(empty.text()).toContain('accepts every mail')
    expect(empty.findAll('.rules-page__template')).toHaveLength(4)
    expect(empty.classes()).toContain('status-panel')
    await w.get('[data-test="smtp-template-mailbox-full"]').trigger('click')
    expect(w.get('[data-test="smtp-rule-editor"]').text()).toContain('New rule')
    expect((w.get('input[placeholder="4.2.2"]').element as HTMLInputElement).value).toBe('4.2.2')
  })

  it('«No replies yet» only when the mails are here and none was answered', async () => {
    stored.value = []
    answer.value = 'loading'
    const w = await mountAt('/smtp/rules', () => json({ data: [rule('a')] }))
    expect(w.find('[aria-label="Loading replies"]').exists()).toBe(true)
    expect(w.text()).not.toContain('No replies yet')
    expect(w.get('.rules-page__right h2').text()).toBe('What the rules did')

    answer.value = 'error'
    await nextTick()
    expect(w.text()).not.toContain('No replies yet')
    await w.get('[role="alert"] button').trigger('click')
    expect(getAll).toHaveBeenCalledOnce()

    answer.value = 'ready'
    await nextTick()
    expect(w.text()).toContain('No replies yet')
  })

  it('the check of a rule waits for the mails too', async () => {
    stored.value = []
    answer.value = 'loading'
    const w = await mountAt('/smtp/rules?rule=a', () => json({ data: [rule('a')] }))
    const check = w.get('[data-test="smtp-rule-check"]')
    expect(check.text()).toBe('Loading the stored mails…')
    answer.value = 'ready'
    await nextTick()
    expect(check.text()).toContain('No stored mails')
  })

  it('a failed load shows an error with Retry', async () => {
    const w = await mountAt('/smtp/rules', () => Promise.reject(new TypeError('down')))
    const error = w.get('[data-test="smtp-rules-error"]')
    expect(error.attributes('role')).toBe('alert')
    expect(error.text()).toContain('Could not load the mail rules')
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
