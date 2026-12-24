import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import PreviewCardFooter from './preview-card-footer.vue'

describe('PreviewCardFooter', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('opens the file in the editor without a new tab (frontend#289)', () => {
    const wrapper = mount(PreviewCardFooter, {
      props: { originConfig: { file: '/app/src/Foo.php', line_number: '12' } },
    })
    const link = wrapper.get('a')
    expect(link.text()).toBe('/app/src/Foo.php:12')
    expect(link.attributes('href')).toMatch(/^\w+:\/\/.*Foo\.php/)
    expect(link.attributes('target')).toBeUndefined()
  })
})
