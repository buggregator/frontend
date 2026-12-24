import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useRay } from '../../lib'
import { rayLabelMock, rayTableMock } from '../../mocks'
import RayPage from './ray-page.vue'

const page = (mock: object, over: object = {}) => {
  const event = { ...mock, payload: { ...(mock as { payload: object }).payload, ...over } }
  return mount(RayPage, { props: { event: useRay().normalizeRayEvent(event as never) } })
}

describe('RayPage', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('says what it is and where it was called, with a link to the line', () => {
    const w = page(rayTableMock)
    expect(w.get('h2').text()).toBe('Table')
    const where = w.get('.event-view__side')
    expect(where.text()).toMatch(/File\S*:\d+/)
    expect(where.find('a').attributes('href')).toBeTruthy()
  })

  it('a label names the dump', () => {
    const { label } = rayLabelMock.payload.payloads.find((p) => p.type === 'label')!.content as { label: string }
    expect(page(rayLabelMock).get('h2').text()).toBe(label)
  })

  it('a dump without a payload or an origin still opens', () => {
    const w = page(rayTableMock, { payloads: [], meta: undefined })
    expect(w.get('h2').text()).toBe('Ray')
    expect(w.find('aside').exists()).toBe(false)
  })
})
