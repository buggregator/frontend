import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { SelectField, SwitchField } from '@/shared/ui'
import { emptyDraft } from '../../lib/mock-rule'
import type { MockRuleInput } from '../../types'
import MockRuleForm from './mock-rule-form.vue'

// Stand-ins: the real panels call the server.
/* eslint-disable vue/one-component-per-file */
const HelpersStub = defineComponent({
  name: 'MockTemplateHelpers',
  emits: ['insert'],
  setup: (_, { emit }) => () => h('button', { class: 'helpers-stub', onClick: () => emit('insert', '{{ path "id" }}') }),
})
const PreviewStub = defineComponent({ name: 'MockTemplatePreview', props: { rule: { type: Object, required: true } }, setup: () => () => h('div', { class: 'preview-stub' }) })

const mountForm = (props: Partial<InstanceType<typeof MockRuleForm>['$props']> = {}) =>
  mount(MockRuleForm, {
    props: { modelValue: { ...emptyDraft(), path: '/users/{id}' }, baseUrl: 'http://h/mock/', ...props },
    global: { stubs: { MockTemplateHelpers: HelpersStub, MockTemplatePreview: PreviewStub } },
    attachTo: document.body,
  })

const lastValue = (w: ReturnType<typeof mountForm>) =>
  (w.emitted('update:modelValue') as MockRuleInput[][]).at(-1)?.[0] as MockRuleInput

const switchOf = (w: ReturnType<typeof mountForm>, label: string) =>
  w.findAllComponents(SwitchField).find((s) => s.props('label') === label)!.get<HTMLInputElement>('[role="switch"]')
// The text an element points at with aria-describedby.
const noteOf = (w: ReturnType<typeof mountForm>, id: string) =>
  w.get(`[id="${w.get(id).attributes('aria-describedby')}"]`).text()

describe('MockRuleForm', () => {
  it('turns header rows into the rule headers', async () => {
    const w = mountForm()
    await w.findAll('button').find((b) => b.text() === 'Add header')!.trigger('click')
    await w.get('[aria-label="Header 2 name"]').setValue('X-Shop')
    await w.get('[aria-label="Header 2 value"]').setValue('1')

    expect(lastValue(w).headers).toEqual({ 'Content-Type': 'application/json', 'X-Shop': '1' })
  })

  it('marks an invalid field and links its message', () => {
    const w = mountForm({ errors: { path: 'Every “{” needs a closing “}”.' } })
    const path = w.find('#mock-f-path')

    expect(path.attributes('aria-invalid')).toBe('true')
    expect(noteOf(w, '#mock-f-path')).toContain('closing')
  })

  it('sets the method and the project from their lists', () => {
    const w = mountForm({ projects: ['shop'] })
    const [method, project] = w.findAllComponents(SelectField)

    method.vm.$emit('update:modelValue', 'POST')
    expect(lastValue(w).method).toBe('POST')
    expect(project.props('options')).toEqual([{ value: '', label: 'All projects' }, { value: 'shop' }])
    project.vm.$emit('update:modelValue', 'shop')
    expect(lastValue(w).project).toBe('shop')
  })

  // #12616, as drawn: the form asks the main thing first.
  it('asks for the match, then the name, then the answer', () => {
    const order = Array.from<Element>(mountForm().element.querySelectorAll('[id^="mock-f-"]')).map((el) => el.id.slice(7))
    expect(order.filter((id) => ['method', 'path', 'name', 'project', 'status', 'body'].includes(id)))
      .toEqual(['method', 'path', 'name', 'project', 'status', 'body'])
  })

  // An emptied number is an error, not a zero.
  it('keeps an emptied number as NaN', async () => {
    const w = mountForm()
    await w.find('#mock-f-status').setValue('')
    expect(lastValue(w).status).toBeNaN()
    await w.find('#mock-f-delay').setValue('250')
    expect(lastValue(w).delay_ms).toBe(250)
  })

  it('formats a JSON body and keeps its size beside an error', async () => {
    const w = mountForm({ modelValue: { ...emptyDraft(), path: '/a', body: '{"a":1}' }, errors: { body: 'Too big' } })
    expect(w.find('#mock-hint-body').text()).toContain('7 B of 1 MB')
    await w.findAll('button').find((b) => b.text() === 'Format JSON')!.trigger('click')
    expect(lastValue(w).body).toBe('{\n  "a": 1\n}')
  })

  it('sets the status from a chip', async () => {
    const w = mountForm()
    await w.findAll('.mock-rule-form__chips button').find((b) => b.text() === '404')!.trigger('click')
    expect(lastValue(w).status).toBe(404)
  })

  it('is read-only for a yaml rule', () => {
    const w = mountForm({ readOnly: true })
    expect(w.find('#mock-f-path').attributes('readonly')).toBeDefined()
    expect(w.find('.mock-rule-form__chips').exists()).toBe(false)
    expect(switchOf(w, 'Template').attributes('disabled')).toBeDefined()
    expect(w.find('#mock-f-method').attributes('disabled')).toBeDefined()
  })

  it('has the template switch off for a new rule and no template tools', () => {
    const w = mountForm()

    expect(switchOf(w, 'Template').element.checked).toBe(false)
    expect(w.find('#mock-f-seed').exists()).toBe(false)
    expect(w.find('.helpers-stub').exists()).toBe(false)
    expect(w.find('.preview-stub').exists()).toBe(false)
  })

  it('turns the template on', async () => {
    const w = mountForm()
    await switchOf(w, 'Template').setValue(true)
    expect(lastValue(w).template).toBe(true)
  })

  it('shows the seed, helpers and preview for a template and edits the seed', async () => {
    const w = mountForm({ modelValue: { ...emptyDraft(), path: '/a', template: true } })
    await w.find('#mock-f-seed').setValue('42')

    expect(lastValue(w).seed).toBe(42)
    expect(w.find('.helpers-stub').exists()).toBe(true)
    expect(w.find('.preview-stub').exists()).toBe(true)
    expect(w.text()).toContain('Template')
  })

  it('inserts a helper at the cursor of the body', async () => {
    const w = mountForm({ modelValue: { ...emptyDraft(), path: '/a', template: true, body: '{"id": }' } })
    const body = w.find('#mock-f-body').element as HTMLTextAreaElement
    body.setSelectionRange(7, 7)
    await w.find('.helpers-stub').trigger('click')

    expect(lastValue(w).body).toBe('{"id": {{ path "id" }}}')
    w.unmount()
  })

  it('marks a template error from the server on the body', () => {
    const w = mountForm({
      modelValue: { ...emptyDraft(), path: '/a', template: true },
      errors: { body: 'template: body:1: unexpected "}" in operand' },
    })
    expect(w.find('#mock-f-body').attributes('aria-invalid')).toBe('true')
    expect(noteOf(w, '#mock-f-body')).toContain('unexpected')
  })

  it('a yaml template rule shows the preview but no helpers', () => {
    const w = mountForm({ readOnly: true, modelValue: { ...emptyDraft(), path: '/a', template: true } })
    expect(w.find('.helpers-stub').exists()).toBe(false)
    expect(w.find('.preview-stub').exists()).toBe(true)
    expect(switchOf(w, 'Template').attributes('disabled')).toBeDefined()
  })
})
