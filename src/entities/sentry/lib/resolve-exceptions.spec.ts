import { describe, expect, it } from 'vitest'
import type { Sentry } from '../types'
import { resolveExceptionValues } from './resolve-exceptions'

// PHP SDK 3.22: throw new PaymentDeclinedException('x', 0, new RuntimeException('y'))
// arrives oldest first: the cause, then the thrown exception (#9406).
const chained = {
  exception: {
    values: [
      { type: 'RuntimeException', value: 'y', mechanism: { type: 'chained', handled: true } },
      { type: 'PaymentDeclinedException', value: 'x', mechanism: { type: 'generic', handled: false } }
    ]
  }
} as unknown as Sentry

describe('resolveExceptionValues', () => {
  it('puts the thrown exception first, its cause after it', () => {
    expect(resolveExceptionValues(chained).map((e) => e.type)).toEqual([
      'PaymentDeclinedException',
      'RuntimeException'
    ])
  })

  it('leaves the payload as it was', () => {
    resolveExceptionValues(chained)
    expect((chained.exception as { values: { type: string }[] }).values[0].type).toBe('RuntimeException')
  })

  it('a single exception and a bare list (sentry-go) stay as they are', () => {
    const single = { exception: { values: [{ type: 'Error', value: 'boom' }] } } as unknown as Sentry
    expect(resolveExceptionValues(single).map((e) => e.type)).toEqual(['Error'])
    const bare = { exception: [{ type: 'A' }, { type: 'B' }] } as unknown as Sentry
    expect(resolveExceptionValues(bare).map((e) => e.type)).toEqual(['B', 'A'])
  })
})
