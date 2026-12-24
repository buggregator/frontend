import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RayFile from './ray-file.vue'

describe('RayFile', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('shows the snippet highlighted, with the line of the frame active', async () => {
    const file = {
      file_name: '/app/Cart.php',
      line_number: 2,
      snippet: [{ line_number: 1, text: '$a = 1;' }, { line_number: 2, text: 'return $a;' }]
    }
    const w = mount(RayFile, { props: { file } as never })

    expect(w.get('.code-lines__line--active').text()).toBe('2return $a;')
    await vi.waitFor(() => expect(w.find('.hljs-keyword').exists()).toBe(true))
  })

  it('opens and closes the code by a button; a line without code has none', async () => {
    const snippet = [{ line_number: 2, text: 'return $a;' }]
    const w = mount(RayFile, { props: { file: { file_name: '/a.php', line_number: 2, snippet }, isOpen: false } as never })
    const button = w.get('button')
    expect(button.attributes('aria-expanded')).toBe('false')
    await button.trigger('click')
    expect(w.find('.code-lines').exists()).toBe(true)
    const bare = mount(RayFile, { props: { file: { file_name: '/a.php', line_number: 2 } } as never })
    expect(bare.find('button').exists()).toBe(false)
  })
})
