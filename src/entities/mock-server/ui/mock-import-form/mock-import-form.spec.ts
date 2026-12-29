import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { FileField, SelectField } from '@/shared/ui'
import MockImportForm from './mock-import-form.vue'

type Form = ReturnType<typeof mount<typeof MockImportForm>>
const pickProject = async (w: Form, value: string) => {
  w.getComponent(SelectField).vm.$emit('update:modelValue', value)
  await w.vm.$nextTick()
}
// The text a field points at with aria-describedby.
const noteOf = (w: Form, id: string) => w.get(`[id="${w.get(id).attributes('aria-describedby')}"]`).text()

const from = (w: Form, source: string) => w.get(`[data-test="mock-import-${source}"]`).trigger('click')

describe('MockImportForm', () => {
  it('submits the pasted text with the chosen project', async () => {
    const w = mount(MockImportForm, { props: { projects: ['shop'] } })
    await from(w, 'text')
    await w.find('#mock-i-spec').setValue('openapi: 3.0.0')
    await pickProject(w, 'shop')
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')?.[0]).toEqual([{ spec: 'openapi: 3.0.0', project: 'shop' }])
  })

  it('says what is missing instead of submitting nothing', async () => {
    const w = mount(MockImportForm, { attachTo: document.body })
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')).toBeUndefined()
    expect(noteOf(w, '#mock-i-url')).toBe('Enter the address of the description.')
    expect(document.activeElement?.id).toBe('mock-i-url')

    await from(w, 'text')
    await w.find('form').trigger('submit')
    expect(noteOf(w, '#mock-i-spec')).toBe('Paste a description.')
    await w.find('#mock-i-spec').setValue('openapi: 3.0.0')
    expect(w.find('#mock-i-spec').attributes('aria-invalid')).toBeUndefined()
    w.unmount()
  })

  it('loads a file, and says when it is too large', async () => {
    const w = mount(MockImportForm, { props: { source: 'file' } })
    const load = async (name: string, size: number) => {
      const file = Object.assign(new File([], name), { text: () => Promise.resolve('openapi: 3.1.0') })
      Object.defineProperty(file, 'size', { value: size })
      w.getComponent(FileField).vm.$emit('update:modelValue', file)
      await flushPromises()
    }
    await load('big.yaml', 21 * 1024 * 1024)
    expect(noteOf(w, 'input[type="file"]')).toBe('big.yaml is larger than 20 MB.')
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')).toBeUndefined()

    await load('stripe.json', 8 * 1024 * 1024)
    expect(w.text()).toContain('stripe.json')
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')?.[0]).toEqual([{ spec: 'openapi: 3.1.0' }])
  })

  it('submits an address and an own base path', async () => {
    const w = mount(MockImportForm)
    await w.find('#mock-i-url').setValue('https://x/openapi.json')
    await w.find('input[type="checkbox"]').setValue(false)
    await w.find('#mock-i-base').setValue('/v2')
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')?.[0]).toEqual([{ url: 'https://x/openapi.json', base_path: '/v2' }])
  })

  it('shows what the server said at the field it is about', async () => {
    const w = mount(MockImportForm, { props: { errors: { url: 'download: x answered 404' } } })
    expect(noteOf(w, '#mock-i-url')).toBe('download: x answered 404')
    await w.setProps({ errors: { spec: 'the spec has no paths' } })
    await from(w, 'text')
    expect(noteOf(w, '#mock-i-spec')).toBe('the spec has no paths')
  })

  it('the file of a known service has its group already', () => {
    const w = mount(MockImportForm, { props: { service: 'Stripe', source: 'file' } })
    expect(w.text()).toContain('The OpenAPI description of Stripe')
    expect(w.find('#mock-i-group').exists()).toBe(false)
  })

  // The server's default group name carries the project when one is picked.
  it('names the default group the server will use', async () => {
    const w = mount(MockImportForm, { props: { projects: ['shop'] } })
    expect(w.find('#mock-i-group-hint').text()).toBe('Empty = openapi:<title of the spec>')
    await pickProject(w, 'shop')
    expect(w.find('#mock-i-group-hint').text()).toBe('Empty = openapi:shop:<title of the spec>')
  })
})
