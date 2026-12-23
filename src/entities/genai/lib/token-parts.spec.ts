import { describe, expect, it } from 'vitest'
import { genaiCallMock } from '../mocks'
import { tokenParts } from './token-parts'

const call = (patch: object) => ({ ...genaiCallMock, ...patch })

describe('tokenParts', () => {
  it('splits the totals, never adds on top of them', () => {
    const [input, output] = tokenParts(
      call({ input_tokens: 3810, cached_tokens: 3290, cache_write_tokens: 100, output_tokens: 412, reasoning_tokens: 12 })
    )
    expect(input.total).toBe(3810)
    expect(input.parts.map((p) => [p.id, p.tokens])).toEqual([['new', 420], ['cache-read', 3290], ['cache-write', 100]])
    expect(output.parts.map((p) => [p.id, p.tokens])).toEqual([['answer', 400], ['reasoning', 12]])
    expect(input.parts.reduce((n, p) => n + p.percent, 0)).toBeCloseTo(100)
  })

  it('a part nobody reported stays unknown', () => {
    const [input] = tokenParts(call({ input_tokens: 10, cached_tokens: null, cache_write_tokens: null }))
    expect(input.parts.map((p) => p.tokens)).toEqual([10, null, null])
  })

  it('an unknown total has no parts', () => {
    const [input, output] = tokenParts(call({ input_tokens: null, output_tokens: 5 }))
    expect(input).toMatchObject({ total: null, parts: [] })
    expect(output.total).toBe(5)
  })

  it('nothing is negative when a provider counts the cache apart', () => {
    const [input] = tokenParts(call({ input_tokens: 10, cached_tokens: 50, cache_write_tokens: 0 }))
    expect(input.parts[0].tokens).toBe(0)
    expect(input.parts.every((p) => p.percent <= 100)).toBe(true)
  })
})
