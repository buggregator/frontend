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

  it('the versions it does not know by name come after those it does', () => {
    const meta = { wp_ray_package_version: '1.7', php_version_id: 80205, php_version: '8.2.5', laravel_ray_package_version: '1.32' }
    const where = page(rayTableMock, { meta }).get('.event-view__side').text()
    expect(where).toMatch(/PHP\s*8\.2\.5[^]*Wp ray\s*1\.7[^]*Laravel ray\s*1\.32/)
    expect(where).not.toContain('80205')
  })

  it('the line of a Laravel log can be copied', () => {
    const w = page(rayTableMock, { payloads: [{ type: 'application_log', content: { value: 'a line' } }] })
    expect(w.getComponent({ name: 'CopyButton' }).props('text')).toBe('a line')
  })

  it('a measure keeps its milliseconds', () => {
    const content = { is_new_timer: false, time_since_last_call: 1234.6, total_time: 41352, max_memory_usage_during_total_time: 0 }
    const text = page(rayTableMock, { payloads: [{ type: 'measure', content }] }).text()
    expect(text).toContain('1.235 s')
    expect(text).toContain('41.352 s')
  })

  // #12641: only the first one was there.
  it('a log shows every value it was given', () => {
    const w = page(rayTableMock, { payloads: [{ type: 'log', content: { values: ['cart total', 84.5, null, false, ''] } }] })
    expect(w.findAll('.ray-log > *').map((box) => box.text().replace(/^Copy/, ''))).toEqual(['cart total', '84.5', 'null', 'false', 'empty string'])
  })

  it('a dump without a payload or an origin still opens', () => {
    const w = page(rayTableMock, { payloads: [], meta: undefined })
    expect(w.get('h2').text()).toBe('Ray')
    expect(w.find('aside').exists()).toBe(false)
  })
})
