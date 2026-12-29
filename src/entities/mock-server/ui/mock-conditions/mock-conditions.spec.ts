import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { SelectField } from '@/shared/ui'
import type { MockCondition } from '../../types'
import MockConditions from './mock-conditions.vue'

const auth: MockCondition = { in: 'header', name: 'Authorization', op: 'equals', value: 'Bearer good' }
const token: MockCondition = { in: 'body', name: 'card.token', op: 'exists' }

// A parent that keeps v-model, so the list re-renders as it would in the form.
const mountList = (modelValue: MockCondition[], props: Record<string, unknown> = {}) => {
  const w = mount(MockConditions, {
    props: {
      modelValue,
      ...props,
      'onUpdate:modelValue': (v: MockCondition[]) => w.setProps({ modelValue: v }),
    },
    attachTo: document.body,
  })
  return w
}

const pick = async (w: ReturnType<typeof mountList>, where: string, value: string) => {
  w.get(where).getComponent(SelectField).vm.$emit('update:modelValue', value)
  await w.vm.$nextTick()
}

const last = (w: ReturnType<typeof mountList>) =>
  (w.emitted('update:modelValue') as MockCondition[][][]).at(-1)?.[0] as MockCondition[]

describe('MockConditions', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('adds a header condition and focuses its name', async () => {
    const w = mountList([])
    await w.find('.mock-conditions__add').trigger('click')
    await w.vm.$nextTick()

    expect(last(w)).toEqual([{ in: 'header', name: '', op: 'equals', value: '' }])
    expect(document.activeElement).toBe(w.find('.mock-conditions__name input').element)
  })

  it('edits where, name, comparison and value', async () => {
    const w = mountList([auth])
    await pick(w, '.mock-conditions__in', 'body')
    await w.find('.mock-conditions__name input').setValue('card.token')
    await pick(w, '.mock-conditions__op', 'not_equals')
    await w.find('.mock-conditions__value input').setValue('tok_ok')

    expect(last(w)).toEqual([{ in: 'body', name: 'card.token', op: 'not_equals', value: 'tok_ok' }])
  })

  it('hides the value for presence checks', () => {
    const w = mountList([token])
    expect(w.find('.mock-conditions__value input').exists()).toBe(false)
    expect(w.text()).toContain('no value needed')
  })

  it('removes a row and keeps focus in the list', async () => {
    const w = mountList([auth, token])
    await w.findAll('[aria-label^="Remove condition"]')[0].trigger('click')
    await w.vm.$nextTick()

    expect(last(w)).toEqual([token])
    expect(document.activeElement).toBe(w.find('.mock-conditions__name input').element)

    await w.find('[aria-label^="Remove condition"]').trigger('click')
    await w.vm.$nextTick()
    expect(document.activeElement).toBe(w.find('.mock-conditions__add').element)
  })

  it('stops at 20 conditions', () => {
    const w = mountList(Array.from({ length: 20 }, () => auth))
    expect(w.find('.mock-conditions__add').attributes('disabled')).toBeDefined()
  })

  it('marks the field a server error is about', () => {
    const w = mountList([auth, auth], {
      errors: { 'conditions.0': 'invalid header name "X Y"', 'conditions.1': 'value must be at most 4096 bytes' },
    })
    const names = w.findAll('.mock-conditions__name input')
    const values = w.findAll('.mock-conditions__value input')

    expect(names[0].attributes('aria-invalid')).toBe('true')
    expect(names[0].attributes('aria-describedby')).toBe('mock-err-conditions-0')
    expect(values[0].attributes('aria-invalid')).toBeUndefined()
    expect(names[1].attributes('aria-invalid')).toBeUndefined()
    expect(values[1].attributes('aria-invalid')).toBe('true')
    expect(w.find('#mock-err-conditions-1').text()).toContain('4096')
  })

  it('shows the rule-order hint once a condition exists', () => {
    expect(mountList([]).text()).not.toContain('top to bottom')
    expect(mountList([auth]).text()).toContain('top to bottom')
  })

  it('is read-only for a yaml rule and hidden when it has none', () => {
    expect(mountList([], { readOnly: true }).find('.mock-conditions').exists()).toBe(false)

    const w = mountList([auth], { readOnly: true })
    expect(w.find('.mock-conditions__name input').attributes('readonly')).toBeDefined()
    expect(w.find('.mock-conditions__in button').attributes('disabled')).toBeDefined()
    expect(w.find('.mock-conditions__add').exists()).toBe(false)
    expect(w.find('[aria-label^="Remove condition"]').exists()).toBe(false)
  })

  it('offers a form field with its own name and example', async () => {
    const w = mountList([auth])
    await pick(w, '.mock-conditions__in', 'form')
    expect(last(w)[0].in).toBe('form')
    expect(w.get('.mock-conditions__in').text()).toContain('Form field')
    const name = w.get('.mock-conditions__name')
    expect(name.get('input').attributes('placeholder')).toBe('metadata[order_id]')
    expect(name.html()).toContain('Condition 1 form field name')
  })

  describe('fields of the captured request', () => {
    const email: MockCondition = { in: 'form', name: 'email', op: 'equals', value: 'jane@example.com' }
    const offer = (w: ReturnType<typeof mountList>, i = 0) => w.findAll('.mock-conditions__offer')[i]

    it('a click takes the field, a second one gives it back', async () => {
      const w = mountList([auth], { offers: [email] })
      expect(offer(w).attributes('aria-pressed')).toBe('false')
      await offer(w).trigger('click')
      expect(last(w)).toEqual([auth, email])
      expect(offer(w).attributes('aria-pressed')).toBe('true')
      await offer(w).trigger('click')
      expect(last(w)).toEqual([auth])
    })

    it('an empty value and «is present» look different', () => {
      const w = mountList([], { offers: [{ ...email, value: '' }, { in: 'form', name: 'photo', op: 'exists' }] })
      expect(offer(w, 0).text()).toBe('email = (empty)')
      expect(offer(w, 1).text()).toBe('photo is present')
    })

    it('a full list takes no more, but gives back', () => {
      const w = mountList([...Array.from({ length: 19 }, () => auth), email], {
        offers: [email, { ...email, name: 'name' }]
      })
      expect(offer(w, 0).attributes('disabled')).toBeUndefined()
      expect(offer(w, 1).attributes('disabled')).toBeDefined()
    })

    it('shows 12 of a long form, then all, with the focus on the next one', async () => {
      const w = mountList([], { offers: Array.from({ length: 15 }, (_, i) => ({ ...email, name: `f${i}` })) })
      expect(w.findAll('.mock-conditions__offer')).toHaveLength(12)
      await w.get('.mock-conditions__offers .mock-conditions__add').trigger('click')
      await w.vm.$nextTick()
      expect(w.findAll('.mock-conditions__offer')).toHaveLength(15)
      expect(document.activeElement).toBe(offer(w, 12).element)
    })

    it('are not there without a form or in a yaml rule', () => {
      expect(mountList([]).find('.mock-conditions__offers').exists()).toBe(false)
      expect(mountList([auth], { offers: [email], readOnly: true }).find('.mock-conditions__offers').exists()).toBe(false)
    })
  })
})
