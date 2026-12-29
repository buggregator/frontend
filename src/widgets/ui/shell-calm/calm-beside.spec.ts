import { describe, expect, it } from 'vitest'
import { RouteName } from '@/shared/types'
import { calmBeside } from './calm-layout'

describe('the button beside the title of a list', () => {
  it.each([
    [{ name: RouteName.EventList, params: { type: 'smtp' } }, 'Rules'],
    [{ name: RouteName.EventList, params: { type: 'plugin' } }, 'Plugins'],
    [{ name: RouteName.Plugins, params: {} }, 'Cards'],
    [{ name: RouteName.EventList, params: { type: 'ray' } }, undefined]
  ])('%o: %s', (route, label) => expect(calmBeside(route)?.label).toBe(label))
})
