import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { ICONS, showIconSet, type IconName } from '@/shared/ui'
import { MONOLOG_LEVEL_KEYS, type MonologLevelKey } from '../../lib/log-line'
import MonologLevel from './monolog-level.vue'

const drawing = (name: string) =>
  mount(MonologLevel, { props: { level: NaN, name, variant: 'inline' } })
    .findAll('path')
    .map((path) => path.attributes('d'))
    .join()

describe('MonologLevel mark', () => {
  afterEach(() => showIconSet('today'))

  it.each<[MonologLevelKey, IconName & keyof typeof ICONS]>([
    ['debug', 'dot'],
    ['info', 'dot'],
    ['notice', 'info'],
    ['warning', 'alert'],
    ['error', 'error'],
    ['critical', 'error'],
    ['alert', 'error'],
    ['emergency', 'error']
  ])("today's look marks %s with %s", (level, icon) => {
    expect(drawing(level)).toBe(ICONS[icon].join())
  })

  it('the brand icons tell every level from the others', async () => {
    await showIconSet('brand')
    expect(new Set(MONOLOG_LEVEL_KEYS.map(drawing)).size).toBe(MONOLOG_LEVEL_KEYS.length)
  })
})
