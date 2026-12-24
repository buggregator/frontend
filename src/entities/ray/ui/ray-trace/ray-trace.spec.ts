import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { RayFrame } from '../../types'
import RayTrace from './ray-trace.vue'

const frame = (file_name: string, vendor_frame: boolean) =>
  ({ file_name, line_number: 1, class: null, method: 'run', vendor_frame }) as RayFrame
const files = (w: ReturnType<typeof mount>) => w.findAll('.ray-file').length

describe('RayTrace', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('shows the steps of the app, those in vendor on a click', async () => {
    const w = mount(RayTrace, { props: { frames: [frame('/app/a.php', false), frame('/vendor/b.php', true)] } })
    expect(files(w)).toBe(1)
    await w.get('.ray-more').trigger('click')
    expect(files(w)).toBe(2)
    expect(w.get('.ray-more').text()).toBe('Hide 1 step in vendor')
  })

  it('a stack without steps draws nothing and does not break the page', () => {
    expect(files(mount(RayTrace, { props: { frames: undefined as never } }))).toBe(0)
  })

  it('a stack of vendor alone is shown whole', () => {
    const w = mount(RayTrace, { props: { frames: [frame('/vendor/b.php', true)] } })
    expect(files(w)).toBe(1)
    expect(w.find('.ray-more').exists()).toBe(false)
  })
})
