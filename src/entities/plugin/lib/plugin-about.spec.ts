import { describe, expect, it } from 'vitest'
import { aboutParts, readyTitle } from './plugin-about'

const at = (hostname: string) => aboutParts(`--   curl http://${hostname}:8000/reports/shop\n--   phpunit --log-junit socket://${hostname}:4010\n`)

describe('aboutParts', () => {
  it('tells commands from words, and stops where the comment does', () => {
    expect(
      aboutParts('-- Reports.\n-- Over HTTP:\n--   one | two\n--   three\n-- Not in CI.\n\n-- the code\n--   four\nreturn {}')
    ).toEqual([
      { type: 'text', text: 'Reports.\nOver HTTP:' },
      { type: 'command', text: 'one | two' },
      { type: 'command', text: 'three' },
      { type: 'text', text: 'Not in CI.' }
    ])
  })

  it('a command over two lines stays one', () => {
    expect(aboutParts('--   curl \\\n--     --data @a')).toEqual([{ type: 'command', text: 'curl \\\n     --data @a' }])
  })

  it.each(['127.0.0.1', 'localhost'])('%s becomes this server; a port of a plugin stays', (hostname) => {
    const { origin, hostname: mine } = window.location
    expect(at(hostname).map((p) => p.text)).toEqual([
      `curl ${origin}/reports/shop`,
      `phpunit --log-junit socket://${mine}:4010`
    ])
  })

  it('a list of words is no command, a block comment is not read', () => {
    expect(aboutParts('-- Takes:\n--   order.created: a card')).toEqual([
      { type: 'text', text: 'Takes:\norder.created: a card' }
    ])
    expect(aboutParts('--[[\n  words\n]]')).toEqual([])
  })

  it('no comment, nothing to say', () => {
    expect(aboutParts('return {}')).toEqual([])
  })
})

it('a title without its link', () => {
  expect(readyTitle('Stripe webhooks: https://docs.stripe.com/api')).toBe('Stripe webhooks')
  expect(readyTitle('GitHub webhook «workflow_run»:')).toBe('GitHub webhook «workflow_run»')
  expect(readyTitle('Reports of tests and linters, one card a run.')).toBe('Reports of tests and linters, one card a run.')
})
