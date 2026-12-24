import { describe, expect, it } from 'vitest'
import type { SentryException, SentryFrame } from '../types'
import { frameGroups, traceText } from './frame-groups'

const f = (in_app?: boolean) => ({ filename: 'a.php', in_app }) as SentryFrame
const shape = (frames: SentryFrame[], open = 0) =>
  frameGroups(frames, open).map((g) => [g.library, g.frames.map((x) => x.index)])

describe('frameGroups', () => {
  it('folds two and more frames of libraries in a row', () => {
    expect(shape([f(true), f(false), f(false), f(true), f(false)])).toEqual([
      [false, [0]],
      [true, [1, 2]],
      [false, [3]],
      [false, [4]]
    ])
  })

  it('never folds the open frame, nor a stack of libraries only', () => {
    expect(shape([f(true), f(false), f(false), f(false)], 2)).toEqual([
      [false, [0]],
      [false, [1]],
      [false, [2]],
      [false, [3]]
    ])
    expect(shape([f(false), f(false)]).every(([library]) => !library)).toBe(true)
  })

  it('keeps every frame when the SDK does not say whose they are', () => {
    expect(shape([f(), f(), f()])).toEqual([[false, [0]], [false, [1]], [false, [2]]])
  })
})

it('traceText: the newest frame first, a frame without a function is {main}', () => {
  const exception = {
    type: 'TypeError',
    value: 'no',
    stacktrace: { frames: [{ filename: 'index.php', lineno: 17 }, { filename: 'app:///Cart.php', function: 'total', lineno: 3 }] }
  } as SentryException
  expect(traceText(exception)).toBe('TypeError: no\n  at total (Cart.php:3)\n  at {main} (index.php:17)')
})
