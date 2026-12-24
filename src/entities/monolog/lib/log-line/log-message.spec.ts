import { describe, expect, it } from 'vitest'
import { levelTone, messageTitle } from './log-message'

describe('messageTitle', () => {
  it('a short message is its own title', () => {
    expect(messageTitle('Payment failed\n')).toEqual({ title: 'Payment failed', rest: '' })
  })
  it('the first line, or its start, when there is more', () => {
    expect(messageTitle('Failed\n  #0 a.php')).toEqual({ title: 'Failed', rest: '  #0 a.php' })
    const long = messageTitle('x'.repeat(500))
    expect(long.title).toHaveLength(200)
    expect(long.rest).toHaveLength(500)
  })
  it('an empty message still has a name', () => {
    expect(messageTitle('').title).toBe('Empty message')
  })
})

it('the tone of a level', () => {
  expect(['debug', 'info', 'notice', 'warning', 'error', 'alert', 'emergency'].map((l) => levelTone(l as never))).toEqual([
    undefined, 'info', 'info', 'warn', 'err', 'err', 'err'
  ])
})
