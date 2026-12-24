import { describe, expect, it } from 'vitest'
import type { CspReport } from '../types'
import { allowLine, wholeInlineCode } from './csp-allow'

const inline = (over: Partial<CspReport> = {}): CspReport => ({
  type: 'csp-violation', directive: 'script-src-elem', blocked: 'inline', sample: 'console.log(1)', policy: "script-src 'self'; report-to csp", ...over
})

describe('wholeInlineCode', () => {
  it('takes a script or a style the browser sent whole', () => {
    expect(wholeInlineCode(inline())).toBe('console.log(1)')
    expect(wholeInlineCode(inline({ directive: 'style-src-elem', sample: 'a{}' }))).toBe('a{}')
  })

  it.each([
    ['cut at 40 characters: its hash would be of another script', inline({ sample: 'a'.repeat(40) })],
    ['cut at 40 units, fewer characters', inline({ sample: `/*${'🎉'.repeat(19)}` })],
    ['no sample', inline({ sample: '' })],
    ['a file', inline({ blocked: 'https://a.test/x.js' })],
    ['a handler: a hash alone does not allow it', inline({ directive: 'script-src-attr' })],
    ['an old browser that does not say if it is a handler', inline({ directive: 'script-src' })]
  ])('nothing for %s', (_, report) => {
    expect(wholeInlineCode(report)).toBe('')
  })
})

describe('allowLine', () => {
  // The hash of the drawing and of `printf 'console.log(1)' | openssl dgst -sha256 -binary | base64`.
  const HASH = "'sha256-CihokcEcBW4atb/CW/XWsvWwbTjqwQlE9nj9ii5ww5M='"

  it.each([
    ['adds the hash to the rule of the policy', "script-src 'self'; report-to csp", `script-src 'self' ${HASH}`],
    ['the closer rule is the one that counts', "script-src *; script-src-elem 'self'", `script-src-elem 'self' ${HASH}`],
    ['of a rule written twice browsers take the first', "script-src 'self'; script-src https://ignored.test", `script-src 'self' ${HASH}`],
    ['a new rule keeps what default-src allowed', "default-src 'self' https://cdn.test", `script-src 'self' https://cdn.test ${HASH}`],
    ['«none» cannot stand beside a hash', "script-src 'none'", `script-src ${HASH}`],
    ['no policy was sent', '', `script-src ${HASH}`]
  ])('%s', async (_, policy, line) => {
    expect(await allowLine(inline({ policy }))).toBe(line)
  })

  it('is empty without the whole code, and where the browser gives no hashing (plain http)', async () => {
    expect(await allowLine(inline({ sample: '' }))).toBe('')
    expect(await allowLine(inline(), null)).toBe('')
  })
})
