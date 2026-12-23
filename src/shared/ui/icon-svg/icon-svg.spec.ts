import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ALL_EVENT_TYPES, PAGES_SETTINGS } from '../../constants'
import { ICONS, IconSvg, type IconName } from '.'

describe('IconSvg', () => {
  it.each(Object.keys(ICONS) as IconName[])('%s: drawn, hidden from screen readers', (name) => {
    const wrapper = mount(IconSvg, { props: { name } })
    expect(wrapper.findAll('path')).toHaveLength(ICONS[name].length)
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.attributes('data-icon')).toBe(name)
  })

  it('one stroke for the whole set', () => {
    const svg = mount(IconSvg, { props: { name: 'plus' } }).get('svg')
    expect(svg.attributes()).toMatchObject({ viewBox: '0 0 24 24', stroke: 'currentColor', 'stroke-width': '2' })
  })

  it('settings is a gear of the shared set: an outline, no frame, no sliders', () => {
    const svg = mount(IconSvg, { props: { name: 'settings' } }).get('svg')
    expect(svg.attributes()).toMatchObject({ fill: 'none', stroke: 'currentColor', 'stroke-width': '2' })
    expect(svg.findAll('path').map((path) => path.attributes('d'))).toEqual(ICONS.settings)
  })

  it('filled paints an icon that is on; without it the icon is an outline', () => {
    const fillOf = (filled?: boolean) => mount(IconSvg, { props: { name: 'star', filled } }).get('svg').attributes('fill')
    expect(fillOf(true)).toBe('currentColor')
    expect(fillOf()).toBe('none')
  })

  it('a size for an icon in a line; without it the class sets the box', () => {
    expect(mount(IconSvg, { props: { name: 'plus', size: 'sm' } }).classes()).toContain('icon-svg--sm')
    expect(mount(IconSvg, { props: { name: 'plus' } }).classes()).toEqual(['icon-svg'])
  })

  it.each(['github', 'sentry', 'ray', 'host'])('draws the mark %s too', (name) => {
    expect(mount(IconSvg, { props: { name } }).find('svg').exists()).toBe(true)
  })

  // One icon per type in the menu; the Sentry types share the mark of the vendor.
  it('every event type has its own drawn icon', () => {
    const names = Object.values(PAGES_SETTINGS)
      .filter((page) => page.eventType !== ALL_EVENT_TYPES)
      .map((page) => page.iconName)
    names.forEach((name) => {
      expect(mount(IconSvg, { props: { name } }).find('svg').exists(), name).toBe(true)
    })
    const own = names.filter((name) => name !== 'sentry')
    expect(new Set(own).size).toBe(own.length)
  })

  it('no two icons of the set are the same drawing', () => {
    const drawings = Object.entries(ICONS)
      .filter(([name]) => !['menu', 'view-list'].includes(name))
      .map(([, paths]) => paths.join())
    expect(new Set(drawings).size).toBe(drawings.length)
  })
})
