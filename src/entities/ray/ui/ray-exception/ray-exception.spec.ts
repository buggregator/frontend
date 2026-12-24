import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { rayExceptionMock } from '../../mocks'
import type { RayContentException } from '../../types'
import RayException from './ray-exception.vue'

// 52 frames, innermost first, as spatie/ray sends them.
const exception = rayExceptionMock.payload.payloads[0].content as RayContentException

// The function of a frame; a frame without one is named by its place.
const titles = (w: ReturnType<typeof mount>) =>
  w.findAll('.ray-file').map((el) => el.find('.ray-file__fn').exists() ? el.get('.ray-file__fn').text() : el.get('.ray-file__path').text())

describe('RayException', () => {
  // RayFile builds IDE links from the settings store.
  beforeEach(() => setActivePinia(createPinia()))

  it('opens at the throwing frame and shows the first 10 in order', () => {
    const w = mount(RayException, { props: { exception } })
    expect(titles(w)).toHaveLength(10)
    expect(titles(w)[0]).toBe('App\\Http\\Controllers\\CallAction:rayException')
    expect(titles(w)[1]).toBe('call_user_func')
    expect(w.text()).not.toContain('null:')
    expect(w.text()).not.toContain('[top]')
  })

  it('shows the rest with a "Show all N frames" button', async () => {
    const w = mount(RayException, { props: { exception } })
    const toggle = w.get('[data-test="ray-exception-toggle"]')
    expect(toggle.element.tagName).toBe('BUTTON')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.text()).toBe('Show all 52 frames')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(titles(w)).toHaveLength(52)
    expect(titles(w)[51]).toBe('/server.php:21')

    await toggle.trigger('click')
    expect(titles(w)).toHaveLength(10)
  })

  it('has no toggle when every frame fits', () => {
    const w = mount(RayException, { props: { exception: { ...exception, frames: exception.frames.slice(0, 3) } } })
    expect(titles(w)).toHaveLength(3)
    expect(w.find('[data-test="ray-exception-toggle"]').exists()).toBe(false)
  })
})
