import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '@/shared/stores'
import { normalizeMonolog } from '../../lib/use-monolog/normalize-monolog'
import { monologWithExtraMock } from '../../mocks'
import type { Monolog } from '../../types'
import PreviewCard from './preview-card.vue'

const getItem = vi.fn()
vi.mock('@/shared/lib/use-events', () => ({ useEvents: () => ({ events: { getItem } }) }))

const render = (payload: Partial<Monolog> & Record<string, unknown>) =>
  mount(PreviewCard, {
    props: { event: normalizeMonolog({ ...monologWithExtraMock, payload } as never) },
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        // The shared frame (header, pin, delete) has tests of its own.
        PreviewCard: { props: ['title'], template: '<article><h2>{{ title }}</h2><slot /><slot name="facts" /></article>' },
      },
    },
  })

const headers = (wrapper: ReturnType<typeof render>) =>
  wrapper.findAll('.monolog-box__label').map((h) => h.text())

describe('monolog PreviewCard: context in the list (frontend#283)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    setActivePinia(createPinia())
    getItem.mockReset()
  })

  it('shows the message only while the setting is off (the default)', async () => {
    const wrapper = render(monologWithExtraMock.payload as never)
    await flushPromises()

    expect(headers(wrapper)).toEqual([])
    expect(wrapper.text()).toContain('Invalid timezone header')
    expect(getItem).not.toHaveBeenCalled()
  })

  it('copies the whole message', () => {
    const wrapper = render({ ...(monologWithExtraMock.payload as object), message: 'first\nsecond' })
    expect(wrapper.getComponent({ name: 'CopyButton' }).props()).toMatchObject({ text: 'first\nsecond', label: 'Copy the message' })
  })

  it('shows context and extra as JSON trees when the setting is on', async () => {
    useSettingsStore().changeMonologInlineContext()
    const wrapper = render(monologWithExtraMock.payload as never)
    await flushPromises()

    expect(headers(wrapper)).toEqual(['context', 'extra'])
    expect(wrapper.findAllComponents({ name: 'JsonTreeView' })).toHaveLength(2)
    expect(wrapper.text()).toContain('timezone_header')
    expect(getItem).not.toHaveBeenCalled()
  })

  it('fetches the full event when the preview has no context', async () => {
    getItem.mockResolvedValue({ uuid: monologWithExtraMock.uuid, payload: monologWithExtraMock.payload })
    useSettingsStore().changeMonologInlineContext()
    const { context: _c, extra: _e, ...slim } = monologWithExtraMock.payload as Record<string, unknown>
    const wrapper = render(slim as never)
    await flushPromises()

    expect(getItem).toHaveBeenCalledWith(monologWithExtraMock.uuid)
    expect(headers(wrapper)).toEqual(['context', 'extra'])
  })

  // #7692: the server updates a record in place (replace key, same uuid); the
  // card kept the first message and context.
  it('shows the new message and context of a record updated in place', async () => {
    useSettingsStore().changeMonologInlineContext()
    const base = monologWithExtraMock.payload as Record<string, unknown>
    const wrapper = render({ ...base, message: 'import 10 %', context: { done: 10 } } as never)
    await flushPromises()

    await wrapper.setProps({
      event: normalizeMonolog({ ...monologWithExtraMock, payload: { ...base, message: 'import 50 %', context: { done: 50 } } } as never),
    })
    await flushPromises()

    expect(wrapper.text()).toContain('import 50 %')
    expect(wrapper.text()).not.toContain('import 10 %')
    expect(wrapper.text()).toContain('50')
    expect(wrapper.text()).not.toContain('10 %')
  })

  it('says the level in its own content: a narrow card hides the labels', () => {
    const level = render(monologWithExtraMock.payload as never).get('[data-test="monolog-card-level"]')
    expect(level.text()).toBe(monologWithExtraMock.payload.level_name)
  })

  it('names itself by the first line; a long rest is cut until asked for', async () => {
    const wrapper = render({ message: ['Failed', ...Array.from({ length: 20 }, (_, i) => `#${i}`)].join('\n'), level: 400, level_name: 'ERROR', context: { order: 'A-1' } } as never)
    expect(wrapper.get('h2').text()).toBe('Failed')
    expect(wrapper.text()).toContain('order A-1')
    expect(wrapper.find('.monolog-card__rest--cut').exists()).toBe(true)
    await wrapper.get('button').trigger('click')
    expect(wrapper.find('.monolog-card__rest--cut').exists()).toBe(false)
  })
})
