import { describe, expect, it } from 'vitest'
import type { RayPayload } from '../types'
import { rayTitle } from './ray-title'

const p = (type: string, content: object = {}) => ({ type, content }) as RayPayload

describe('rayTitle', () => {
  it.each<[string, RayPayload[]]>([
    ['Cart', [p('log'), p('label', { label: 'Cart' })]],
    ['Query', [p('color', { color: 'green' }), p('executed_query')]],
    ['HTML', [p('custom', { label: 'HTML' })]],
    ['Value', [p('custom')]],
    ['Something new', [p('something_new')]],
    ['Color', [p('color')]],
    ['Ray', []]
  ])('%s', (title, payloads) => {
    expect(rayTitle(payloads)).toBe(title)
  })
})
