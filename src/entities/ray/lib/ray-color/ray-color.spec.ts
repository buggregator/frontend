import { describe, expect, it } from 'vitest'
import { rayColorClass } from './ray-color'

describe('rayColorClass', () => {
  it('maps every Ray color to a literal class', () => {
    expect(['green', 'orange', 'red', 'purple', 'blue'].map((c) => rayColorClass(c))).toEqual([
      ['text-green-700', 'dark:text-green-400'],
      ['text-orange-700', 'dark:text-orange-400'],
      ['text-red-700', 'dark:text-red-400'],
      ['text-purple-700', 'dark:text-purple-400'],
      ['text-blue-700', 'dark:text-blue-400'],
    ])
  })

  it('keeps the default color for gray, unknown or no color', () => {
    expect(rayColorClass('gray')).toEqual([])
    expect(rayColorClass('pink')).toEqual([])
    expect(rayColorClass(undefined)).toEqual([])
  })
})
