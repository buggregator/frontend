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
})
