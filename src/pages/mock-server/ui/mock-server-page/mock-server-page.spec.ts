import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useEventsStore } from '@/shared/stores'
import { SelectField } from '@/shared/ui'
import MockServerPage from './mock-server-page.vue'

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))

// The server's answers: rules and captured requests fail on their own.
let requestsFail = false
let rulesFail = false

const open = async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }]
  })
  const w = mount(MockServerPage, {
    attachTo: document.body,
    global: { plugins: [router] }
  })
  await vi.dynamicImportSettled()
  await flushPromises()
  return w
}
const button = (w: Awaited<ReturnType<typeof open>>, text: string) =>
  w.findAll('button').find((b) => b.text() === text)!

describe('MockServerPage: empty and failed', () => {
  beforeEach(() => {
    requestsFail = rulesFail = false
    setActivePinia(createPinia())
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    vi.stubGlobal('fetch', vi.fn((url: string) => {
      const failed = String(url).includes('/requests') ? requestsFail : rulesFail
      return failed ? json({ message: 'db' }, 500) : json({ data: [] })
    }))
    useEventsStore().setAvailableProjects([
      { key: 'shop', name: 'Shop', is_default: false },
      { key: 'blog', name: 'Blog', is_default: false }
    ])
    useEventsStore().setActiveProjectKey('shop')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('empty: asks which API the app calls; the header does not repeat its buttons', async () => {
    const w = await open()
    expect(w.get('.mock-start--page').text()).toContain('Which API does your app call?')
    expect(w.find('[data-test="setup-help-button"]').exists()).toBe(true)
    expect(w.find('.mock-page__url').exists()).toBe(false)
    await button(w, 'Write a rule by hand').trigger('click')
    expect(w.find('.mock-start').exists()).toBe(false)
    expect(w.find('form').exists()).toBe(true)
    w.unmount()
  })

  it('a new rule is switched off in the head of the form and sent so', async () => {
    const w = await open()
    await button(w, 'Write a rule by hand').trigger('click')
    const enabled = w.findAll<HTMLInputElement>('input[type="checkbox"]').find((el) => el.element.closest('label')?.textContent?.includes('Enabled'))!
    expect(enabled.element.checked).toBe(true)
    await enabled.setValue(false)
    await w.get('#mock-f-path').setValue('/a')
    await w.get('form').trigger('submit')
    await flushPromises()
    const post = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]!.body))).toMatchObject({ path: '/a', enabled: false })
    w.unmount()
  })

  it('the server refuses a rule: the focus goes to the first wrong field', async () => {
    const w = await open()
    await button(w, 'Write a rule by hand').trigger('click')
    await w.get('#mock-f-path').setValue('/a')
    vi.mocked(fetch).mockImplementation(() => json({ message: 'no', errors: { path: 'Taken' } }, 422) as never)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(document.activeElement?.id).toBe('mock-f-path')

    vi.mocked(fetch).mockImplementation(() => json({ message: 'no', errors: { project: 'At most 200 rules' } }, 422) as never)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.get('form').text()).toContain('At most 200 rules')
    w.unmount()
  })

  it('a server that knows no form conditions says so at the condition; the rule is kept', async () => {
    const w = await open()
    await button(w, 'Write a rule by hand').trigger('click')
    await w.get('#mock-f-path').setValue('/v1/customers')
    await button(w, 'Add condition').trigger('click')
    w.get('.mock-conditions__in').getComponent(SelectField).vm.$emit('update:modelValue', 'form')
    await flushPromises()
    await w.get('.mock-conditions__name input').setValue('metadata[order_id]')
    vi.mocked(fetch).mockImplementation(
      () => json({ message: 'no', errors: { 'conditions.0': 'in must be "header" or "body"' } }, 422) as never
    )
    await w.get('form').trigger('submit')
    await flushPromises()

    const post = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(JSON.parse(String(post[1]!.body)).conditions).toEqual([{ in: 'form', name: 'metadata[order_id]', op: 'equals', value: '' }])
    expect(w.get('#mock-err-conditions-0').text()).toContain('in must be "header" or "body"')
    expect(w.get('[role="alert"]').text()).toContain('The server rejected the rule')
    expect(w.get<HTMLInputElement>('.mock-conditions__name input').element.value).toBe('metadata[order_id]')
    w.unmount()
  })

  it('rules failed: only the error, never «No rules yet»; «Try again» loads them', async () => {
    rulesFail = true
    const w = await open()
    expect(w.get('.status-panel--error').text()).toContain('Could not load the mock server')
    expect(w.text()).not.toContain('No rules yet')
    rulesFail = false
    await button(w, 'Try again').trigger('click')
    await flushPromises()
    expect(w.find('.status-panel--error').exists()).toBe(false)
    expect(w.find('.mock-start--page').exists()).toBe(true)
    w.unmount()
  })

  it('requests failed on a project switch: an open rule form stays', async () => {
    const w = await open()
    await button(w, 'Write a rule by hand').trigger('click')
    requestsFail = true
    useEventsStore().setActiveProjectKey('blog')
    await flushPromises()
    expect(w.find('form').exists()).toBe(true)
    expect(w.find('.status-panel--error').exists()).toBe(false)
    w.unmount()
  })
})
