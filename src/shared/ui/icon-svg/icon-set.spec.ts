import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { ICON_STAND_INS } from './icons'
import { BRAND_ACCENTS, BRAND_ICONS } from './icons-brand'
import { ICONS, IconSvg, showIconSet } from '.'

const drawn = (name: string) =>
  mount(IconSvg, { props: { name } })
    .findAll('path')
    .map((path) => path.attributes('d'))

const standIns = Object.entries(ICON_STAND_INS) as [string, keyof typeof ICONS][]

describe('icon sets', () => {
  afterEach(() => showIconSet('today'))

  it.each(standIns)('today draws %s as %s', (name, standIn) => {
    expect(drawn(name)).toEqual([...ICONS[standIn]])
  })

  it('the brand set draws every name, and no name it alone knows', async () => {
    const names = [...Object.keys(ICONS), ...Object.keys(ICON_STAND_INS)]
    // Drawn in icon-svg.vue for today's look.
    expect(Object.keys(BRAND_ICONS).sort()).toEqual([...names, 'docs', 'host'].sort())

    await showIconSet('brand')
    expect(drawn('errors')).toEqual([...BRAND_ICONS.errors])
    expect(drawn('host')).toEqual([...BRAND_ICONS.host])
  })

  it('redraws the icons on the page when the set changes', async () => {
    const icon = mount(IconSvg, { props: { name: 'bell' } })
    await showIconSet('brand')
    await nextTick()
    expect(icon.get('path').attributes('d')).toBe(BRAND_ICONS.bell[0])

    await showIconSet('today')
    await nextTick()
    expect(icon.get('path').attributes('d')).toBe(ICONS.bell[0])
  })

  it('keeps the last set asked for when the brand one arrives late', async () => {
    const late = showIconSet('brand')
    await showIconSet('today')
    await late
    expect(drawn('bell')).toEqual([...ICONS.bell])
  })

  it('keeps the marks of the vendors in both sets', async () => {
    const mark = () => mount(IconSvg, { props: { name: 'sentry' } }).html()
    const today = mark()
    await showIconSet('brand')
    expect(mark()).toBe(today)
  })

  it('marks the accent detail, the last path, in the brand set only', async () => {
    const accents = (name: string) =>
      mount(IconSvg, { props: { name } })
        .findAll('path')
        .map((path) => path.classes('icon-svg__accent'))
    expect(accents('events')).not.toContain(true)

    await showIconSet('brand')
    expect(accents('events')).toEqual([false, false, true])
    expect(BRAND_ACCENTS.has('error')).toBe(false)
    expect(accents('error')).not.toContain(true)
  })

  it('keeps the icons it has when the brand set does not load', async () => {
    vi.resetModules()
    vi.doMock('./icons-brand', () => {
      throw new Error('offline')
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fresh = await import('.')
    await fresh.showIconSet('brand')

    const icon = mount(fresh.IconSvg, { props: { name: 'bell' } })
    expect(icon.get('path').attributes('d')).toBe(ICONS.bell[0])
    expect(warn).toHaveBeenCalledOnce()
    vi.doUnmock('./icons-brand')
  })
})
