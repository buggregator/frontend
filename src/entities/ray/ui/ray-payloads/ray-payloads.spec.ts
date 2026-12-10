import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import {
  rayClearScreenMock,
  rayColorMock,
  rayNewScreenMock,
  rayNotifyMock,
  raySeparatorMock,
  raySizeMock,
} from '../../mocks'
import type { RayPayload } from '../../types'
import RayPayloads from './ray-payloads.vue'

const render = (payloads: unknown[]) =>
  mount(RayPayloads, { props: { payloads: payloads as RayPayload[] } })

describe('RayPayloads', () => {
  it('colors the dump before ->green() and renders no card for the color', () => {
    const w = render(rayColorMock.payload.payloads)
    const items = w.findAll('.ray-payloads__item')
    expect(items).toHaveLength(1)
    expect(items[0].attributes('data-color')).toBe('green')
    expect(items[0].classes()).toContain('border-green-500')
    expect(items[0].text()).toContain('this is green')
  })

  it('sizes the dump before ->large()', () => {
    const w = render(raySizeMock.payload.payloads)
    const items = w.findAll('.ray-payloads__item')
    expect(items).toHaveLength(1)
    expect(items[0].classes()).toContain('ray-payloads__item--lg')
  })

  it('renders ->separator() as a divider line', () => {
    const w = render(raySeparatorMock.payload.payloads)
    expect(w.find('hr[data-test="ray-separator"]').exists()).toBe(true)
  })

  it('renders ->newScreen("Checkout") as a break titled with the name', () => {
    const w = render(rayNewScreenMock.payload.payloads)
    const screen = w.get('[data-test="ray-new-screen"]')
    expect(screen.attributes('role')).toBe('separator')
    expect(screen.text()).toBe('Checkout')
  })

  it('renders ->clearScreen() (an empty name) as just the break', () => {
    const w = render(rayClearScreenMock.payload.payloads)
    expect(w.get('[data-test="ray-new-screen"]').text()).toBe('')
  })

  it('shows the text of ->notify(), not the origin file', () => {
    const w = render(rayNotifyMock.payload.payloads)
    expect(w.get('[data-test="ray-notify"]').text()).toBe('This is my notification')
    expect(w.text()).not.toContain('null:')
    expect(w.text()).not.toContain('RayCommon.php')
  })

  it('says what a bare ray()->green() sent instead of an empty card', () => {
    const w = render([{ type: 'color', content: { color: 'green' } }])
    expect(w.findAll('.ray-payloads__item')).toHaveLength(0)
    expect(w.text()).toBe('color: green')
  })
})
