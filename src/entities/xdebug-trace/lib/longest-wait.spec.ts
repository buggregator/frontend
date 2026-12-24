import { describe, expect, it } from 'vitest'
import type { XdebugTraceSummary } from '../types'
import { isHeavy, longestWait } from './longest-wait'

const stat = (func: string, self: number, count = 1) => ({ func, self, incl: self, count, user: false })
const summary = (top: ReturnType<typeof stat>[], duration = 1) => ({ duration, top }) as unknown as XdebugTraceSummary

describe('longestWait', () => {
  it('names the function that took at least half of the time by itself', () => {
    expect(longestWait(summary([stat('fgets', 0.93, 13), stat('require', 0.02)]))).toEqual({ func: 'fgets', percent: 93, count: 13 })
  })

  it('picks the biggest, whatever order the server sends', () => {
    expect(longestWait(summary([stat('a', 0.1), stat('b', 0.6)]))?.func).toBe('b')
  })

  it.each([
    ['time is spread', summary([stat('a', 0.4), stat('b', 0.4)])],
    ['no calls', summary([])],
    ['no duration', summary([stat('a', 1)], 0)],
    ['the script itself', summary([stat('{main}', 0.9)])],
    ['no summary', null]
  ])('nothing to say: %s', (_, value) => {
    expect(longestWait(value)).toBeNull()
  })
})

describe('isHeavy', () => {
  it('marks a call under {main} with half of the time in it', () => {
    expect(isHeavy({ level: 2, incl: 0.5 }, 1)).toBe(true)
    expect(isHeavy({ level: 2, incl: 0.49 }, 1)).toBe(false)
    expect(isHeavy({ level: 1, incl: 1 }, 1)).toBe(false)
    expect(isHeavy({ level: 2, incl: 0 }, 0)).toBe(false)
  })
})
