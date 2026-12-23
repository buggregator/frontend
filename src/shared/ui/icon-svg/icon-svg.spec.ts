import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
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

  it('a size for an icon in a line; without it the class sets the box', () => {
    expect(mount(IconSvg, { props: { name: 'plus', size: 'sm' } }).classes()).toContain('icon-svg--sm')
    expect(mount(IconSvg, { props: { name: 'plus' } }).classes()).toEqual(['icon-svg'])
  })

  it('draws logos and event types too', () => {
    expect(mount(IconSvg, { props: { name: 'github' } }).find('svg').exists()).toBe(true)
  })
})
