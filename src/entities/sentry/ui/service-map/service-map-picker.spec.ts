import { flushPromises, mount } from '@vue/test-utils'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { MapNode } from '../../lib/service-map/service-map-model'
import ServiceMapPicker from './service-map-picker.vue'

// The list of the field is a chunk of its own.
beforeAll(() => import('@/shared/ui/fields/field-list.vue'))

const nodes = Array.from({ length: 12 }, (_, i) => ({ id: `svc-${i}`, label: `svc-${i}`, inCount: 100 - i, external: false }) as MapNode)

describe('ServiceMapPicker (#6549)', () => {
  it('keeps the active option in view while the arrows move it', async () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    const w = mount(ServiceMapPicker, { props: { nodes, selected: null }, attachTo: document.body })
    await w.get('[data-test="svc-picker"] button').trigger('click')
    await flushPromises()
    const input = w.get('input')
    for (let i = 0; i < 5; i++) await input.trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    expect(scroll).toHaveBeenLastCalledWith({ block: 'nearest' })
    expect((scroll.mock.contexts.at(-1) as HTMLElement).textContent).toContain('svc-4')
    await input.trigger('keydown', { key: 'Enter' })
    expect(w.emitted('pick')).toEqual([['svc-4']])
    w.unmount()
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  it('«All services» clears the pick; Esc closes the list only', async () => {
    const onKey = vi.fn()
    document.addEventListener('keydown', onKey)
    const w = mount(ServiceMapPicker, { props: { nodes, selected: 'svc-3' }, attachTo: document.body })
    const button = w.get('[data-test="svc-picker"] button')
    expect(button.attributes('aria-label')).toBe('Service: svc-3')
    await button.trigger('click')
    await flushPromises()
    await w.get('input').trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="listbox"]').exists()).toBe(false)
    expect(onKey).not.toHaveBeenCalled()
    await button.trigger('click')
    await flushPromises()
    await w.get('[data-value=""]').trigger('click')
    expect(w.emitted('pick')).toEqual([[null]])
    document.removeEventListener('keydown', onKey)
    w.unmount()
  })
})
