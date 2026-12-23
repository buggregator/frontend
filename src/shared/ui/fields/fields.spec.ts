import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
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

  it('sm has no label above: it is the name of the input', () => {
    const w = mount(TextField, { props: { label: 'Watch', size: 'sm' } })
    expect(w.find('label').exists()).toBe(false)
    expect(w.get('input').attributes('aria-label')).toBe('Watch')
    expect(w.get('input').attributes('aria-invalid')).toBeUndefined()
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
})
