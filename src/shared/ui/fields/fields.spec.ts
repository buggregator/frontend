import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { CheckField, ChoiceChips, FileField, NumberField, RadioField, SwitchField, TextArea, TextField } from './index'

beforeEach(() => setActivePinia(createPinia()))

describe('TextField', () => {
  it('ties the label, the input and the error together', () => {
    const w = mount(TextField, { props: { label: 'Host', error: 'Enter a host' }, attrs: { placeholder: 'mail.test' } })
    const input = w.get('input')
    expect(w.get('label').attributes('for')).toBe(input.attributes('id'))
    expect(input.attributes('placeholder')).toBe('mail.test')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(w.get(`[id="${input.attributes('aria-describedby')}"]`).text()).toBe('Enter a host')
  })

  it('keeps a space between the label and its note', () => {
    const w = mount(TextField, { props: { label: 'Name', labelNote: 'optional' } })
    expect(w.get('label').element.textContent).toBe('Name optional')
  })

  it('sm has no label above: it is the name of the input', () => {
    const w = mount(TextField, { props: { label: 'Watch', size: 'sm' } })
    expect(w.find('label').exists()).toBe(false)
    expect(w.get('input').attributes('aria-label')).toBe('Watch')
    expect(w.get('input').attributes('aria-invalid')).toBeUndefined()
  })

  it('an error that appears does not take the focus out of the input', async () => {
    const w = mount(TextField, { props: { label: 'Watch', size: 'sm' }, attachTo: document.body })
    const input = w.get('input').element
    input.focus()
    await w.setProps({ error: 'Enter an expression' })
    expect(w.get('input').element).toBe(input)
    expect(document.activeElement).toBe(input)
    w.unmount()
  })

  it('shows the hint until there is an error', async () => {
    const w = mount(TextField, { props: { label: 'Host', hint: 'Without the port' } })
    expect(w.text()).toContain('Without the port')
    await w.setProps({ error: 'Enter a host' })
    expect(w.text()).not.toContain('Without the port')
  })
})

describe('NumberField', () => {
  it('gives a number, and null when empty', async () => {
    const w = mount(NumberField, { props: { label: 'Delay', modelValue: 5, suffix: 'ms' } })
    expect((w.get('input').element as HTMLInputElement).value).toBe('5')
    expect(w.text()).toContain('ms')
    await w.get('input').setValue('250')
    await w.get('input').setValue('')
    // The page says what is wrong with it; the text stays.
    await w.get('input').setValue('5s')
    expect(w.emitted('update:modelValue')).toEqual([[250], [null], [NaN]])
  })

  it.each(['1.5', '-2', 'abc'])('NumberField: typing «%s» keeps the text', async (text) => {
    const value = ref<number | null>(null)
    const Page = defineComponent({
      setup: () => () => h(NumberField, { label: 'n', modelValue: value.value, 'onUpdate:modelValue': (v: number | null) => (value.value = v) })
    })
    const w = mount(Page, { attachTo: document.body })
    const input = w.get('input').element as HTMLInputElement
    input.focus()
    for (const ch of text) {
      input.value += ch
      input.dispatchEvent(new Event('input'))
      await nextTick()
    }
    expect(input.value).toBe(text)
  })
})

describe('TextArea and FileField', () => {
  it('TextArea passes rows and the text', async () => {
    const w = mount(TextArea, { props: { label: 'Body' }, attrs: { rows: 8 } })
    expect(w.get('textarea').attributes('rows')).toBe('8')
    await w.get('textarea').setValue('{}')
    expect(w.emitted('update:modelValue')).toEqual([['{}']])
  })

  it('FileField names the picked file', async () => {
    const w = mount(FileField, { props: { label: 'Collection' } })
    expect(w.text()).toContain('Choose file')
    await w.setProps({ modelValue: new File(['x'], 'orders.json') })
    expect(w.text()).toContain('orders.json')
  })
})

describe('ChoiceChips', () => {
  const options = [{ value: 'warn', label: 'Warning', count: 1200 }, { value: 'error' }]

  it('a first click leaves only its value, the next adds, a second click takes off', async () => {
    const w = mount(ChoiceChips, { props: { label: 'Level', options, modelValue: [] } })
    const [warn, error] = w.findAll('button')
    await error.trigger('click')
    await w.setProps({ modelValue: ['error'] })
    expect(error.attributes('aria-pressed')).toBe('true')
    await warn.trigger('click')
    await error.trigger('click')
    expect(w.emitted('update:modelValue')).toEqual([[['error']], [['error', 'warn']], [['warn']]])
  })

  it('shows a count only where there is one', () => {
    const [warn, error] = mount(ChoiceChips, { props: { label: 'Level', options } }).findAll('button')
    expect(warn.attributes('aria-label')).toBe('Warning, 1,200')
    expect(error.find('.choice-chips__count').exists()).toBe(false)
  })
})

describe('CheckField, RadioField, SwitchField', () => {
  it('are native controls named by their line', async () => {
    const check = mount(CheckField, { props: { label: 'Keep a copy' } })
    await check.get('input[type="checkbox"]').setValue(true)
    expect(check.emitted('update:modelValue')).toEqual([[true]])
    expect(check.get('label').text()).toBe('Keep a copy')

    const radio = mount(RadioField, { props: { label: 'Step', value: 'step', name: 'mode', modelValue: '' } })
    await radio.get('input[type="radio"]').setValue()
    expect(radio.emitted('update:modelValue')).toEqual([['step']])

    const toggle = mount(SwitchField, { props: { label: 'Key hints', hideLabel: true, modelValue: true } })
    await nextTick()
    expect(toggle.get('[role="switch"]').element).toHaveProperty('checked', true)
    expect(toggle.get('.sr-only').text()).toBe('Key hints')
  })

  it('a locked switch can be reached and read, not turned', async () => {
    const w = mount(SwitchField, { props: { label: 'Menu item', modelValue: true, locked: true, describedBy: 'why' } })
    const box = w.get<HTMLInputElement>('input')
    expect(box.attributes()).toMatchObject({ 'aria-disabled': 'true', 'aria-describedby': 'why' })
    expect(box.attributes('disabled')).toBeUndefined()
    await box.setValue(false)
    await box.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('update:modelValue')).toBeUndefined()
    expect(box.element.checked).toBe(true)
  })

  it('half: a part of its rows is on, one press turns all on; the slot is its name', async () => {
    const w = mount(CheckField, { props: { label: 'All of Refunds', half: true }, slots: { default: '<b>Refunds</b>' } })
    const box = w.get<HTMLInputElement>('input')
    expect(box.element.indeterminate).toBe(true)
    expect(w.find('[data-icon="minus"]').exists()).toBe(true)
    expect(w.get('label').text()).toBe('Refunds')
    await box.trigger('change')
    expect(w.emitted('update:modelValue')).toEqual([[true]])
  })

  it.each([CheckField, SwitchField])('a refused change leaves the box as the page has it', async (Field) => {
    // Controlled: the page keeps false whatever the field asks for.
    const w = mount(Field, { props: { label: 'Enabled', modelValue: false, 'onUpdate:modelValue': () => {} } })
    const box = w.get<HTMLInputElement>('input')
    await box.setValue(true)
    await nextTick()
    expect(box.element.checked).toBe(false)
  })
})
