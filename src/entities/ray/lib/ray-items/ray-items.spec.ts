import { describe, expect, it } from 'vitest'
import { rayColorMock, raySizeMock } from '../../mocks'
import type { RayPayload } from '../../types'
import { buildRayItems } from './ray-items'

const origin = { file: '/app/Modules/Ray/RayCommon.php', line_number: 65, hostname: 'ButschsterLpp' }
const log = (value: string): RayPayload => ({ type: 'log', content: { values: [value] }, origin })
const color = (c: string): RayPayload => ({ type: 'color', content: { color: c }, origin })

describe('buildRayItems', () => {
  it('applies ->green() to the dump before it, with no card of its own', () => {
    // ray('this is green')->green(): the server merges both requests (same uuid).
    const { items, modifiers } = buildRayItems(rayColorMock.payload.payloads as RayPayload[])
    expect(items.map((i) => [i.payload.type, i.color])).toEqual([['log', 'green']])
    expect(modifiers).toEqual({})
  })

  it('applies ->large() to the dump before it', () => {
    const { items } = buildRayItems(raySizeMock.payload.payloads as RayPayload[])
    expect(items.map((i) => [i.payload.type, i.size])).toEqual([['log', 'lg']])
  })

  it('lets the last color win, and leaves later payloads alone', () => {
    const { items } = buildRayItems([log('a'), color('green'), color('red'), log('b')])
    expect(items.map((i) => i.color)).toEqual(['red', undefined])
  })

  it('does not color a separator or a new screen', () => {
    const { items } = buildRayItems([
      { type: 'separator', content: [] },
      log('a'),
      color('blue'),
    ])
    expect(items.map((i) => i.color)).toEqual([undefined, 'blue'])
  })

  it('keeps a bare ray()->green()->large() as modifiers with nothing to style', () => {
    const { items, modifiers } = buildRayItems([color('green'), { type: 'size', content: { size: 'lg' } }])
    expect(items).toEqual([])
    expect(modifiers).toEqual({ color: 'green', size: 'lg' })
  })
})
