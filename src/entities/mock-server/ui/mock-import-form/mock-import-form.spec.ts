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

describe('MockImportForm', () => {
  it('submits the pasted spec with the chosen project', async () => {
    const w = mount(MockImportForm, { props: { projects: ['shop'] } })
    await w.find('#mock-i-spec').setValue('openapi: 3.0.0')
    await pickProject(w, 'shop')
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')?.[0]).toEqual([{ spec: 'openapi: 3.0.0', project: 'shop' }])
  })

  it('says what is missing instead of submitting an empty spec', async () => {
    const w = mount(MockImportForm, { attachTo: document.body })
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')).toBeUndefined()
    expect(w.find('#mock-i-spec').attributes('aria-invalid')).toBe('true')
    expect(noteOf(w, '#mock-i-spec')).toBe('Paste a spec or load a file.')
    expect(document.activeElement?.id).toBe('mock-i-spec')

    await w.find('#mock-i-spec').setValue('openapi: 3.0.0')
    expect(w.find('#mock-i-spec').attributes('aria-invalid')).toBeUndefined()
    expect(w.text()).not.toContain('Paste a spec or load a file.')
    w.unmount()
  })

  it('loads a file into the spec, and says when it is too large', async () => {
    const w = mount(MockImportForm)
    const load = async (name: string, size: number) => {
      const file = Object.assign(new File([], name), { text: () => Promise.resolve('openapi: 3.1.0') })
      Object.defineProperty(file, 'size', { value: size })
      w.getComponent(FileField).vm.$emit('update:modelValue', file)
      await flushPromises()
    }
    await load('big.yaml', 6 * 1024 * 1024)
    expect(noteOf(w, 'input[type="file"]')).toBe('big.yaml is larger than 5 MB.')
    expect(w.find<HTMLTextAreaElement>('#mock-i-spec').element.value).toBe('')

    await load('shop.yaml', 14)
    expect(w.text()).not.toContain('larger than 5 MB')
    expect(w.text()).toContain('shop.yaml')
    expect(w.find<HTMLTextAreaElement>('#mock-i-spec').element.value).toBe('openapi: 3.1.0')
  })

  it('asks for the url on the URL tab', async () => {
    const w = mount(MockImportForm)
    await w.get('[data-test="mock-import-url"]').trigger('click')
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')).toBeUndefined()
    expect(w.find('#mock-i-url').attributes('aria-invalid')).toBe('true')
    expect(noteOf(w, '#mock-i-url')).toBe('Enter the spec URL.')
  })

  it('submits a url and an own base path', async () => {
    const w = mount(MockImportForm)
    await w.get('[data-test="mock-import-url"]').trigger('click')
    await w.find('#mock-i-url').setValue('https://x/openapi.json')
    await w.find('input[type="checkbox"]').setValue(false)
    await w.find('#mock-i-base').setValue('/v2')
    await w.find('form').trigger('submit')
    expect(w.emitted('submit')?.[0]).toEqual([{ url: 'https://x/openapi.json', base_path: '/v2' }])
  })

  it('shows a server error on the url field', async () => {
    const w = mount(MockImportForm, { props: { errors: { url: 'download: x answered 404' } } })
    await w.get('[data-test="mock-import-url"]').trigger('click')
    expect(w.find('#mock-i-url').attributes('aria-invalid')).toBe('true')
    expect(noteOf(w, '#mock-i-url')).toBe('download: x answered 404')
  })

  // A re-import replaces the group's rules: the person is told before.
  it('warns when the group exists', async () => {
    const w = mount(MockImportForm, { props: { groups: new Map([['openapi:Shop', 3]]) } })
    expect(w.find('.mock-import__warn').exists()).toBe(false)
    await w.find('#mock-i-group').setValue('openapi:Shop')
    expect(w.find('.mock-import__warn').text()).toContain('has 3 rules')
    expect(w.find('#mock-i-group').attributes('aria-describedby')).toBe('mock-i-group-hint mock-i-group-warn')
  })

  it('shows the result with the skipped operations', () => {
    const w = mount(MockImportForm, {
      props: {
        result: {
          group: 'openapi:Shop', title: 'Shop', rules: [],
          skipped: [{ method: 'GET', path: '/f/{n}.json', reason: 'path: bad parameter segment' }],
        },
      },
    })
    expect(w.find('[role="status"]').text()).toContain('0 rules')
    expect(w.find('.mock-import__skipped').text()).toContain('GET /f/{n}.json')
    expect(w.find('form').exists()).toBe(false)
  })

  // The server's default group name carries the project when one is picked.
  it('names the default group the server will use', async () => {
    const w = mount(MockImportForm, { props: { projects: ['shop'] } })
    expect(w.find('#mock-i-group-hint').text()).toBe('Empty = openapi:<title of the spec>')
    await pickProject(w, 'shop')
    expect(w.find('#mock-i-group-hint').text()).toBe('Empty = openapi:shop:<title of the spec>')
  })
})
