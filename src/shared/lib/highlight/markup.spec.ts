import { describe, expect, it } from 'vitest'
import { markHtml, splitHtmlLines } from './markup'

const mark = (i: number, text: string) => `<span class="code-mark" data-mark="${i}">${text}</span>`

describe('markHtml', () => {
  it('marks inside a token and keeps the token', () => {
    expect(markHtml('<span class="s">abcd</span>', [{ start: 1, end: 3 }])).toBe(
      `<span class="s">a${mark(0, 'bc')}d</span>`
    )
  })

  it('splits a mark that crosses tokens', () => {
    expect(markHtml('ab<span class="s">cd</span>', [{ start: 1, end: 3 }])).toBe(
      `a${mark(0, 'b')}<span class="s">${mark(0, 'c')}d</span>`
    )
  })

  it('counts an entity as one character and marks it whole', () => {
    expect(markHtml('&lt;a&amp;b', [{ start: 1, end: 3 }])).toBe(`&lt;${mark(0, 'a')}${mark(0, '&amp;')}b`)
  })

  it('marks several ranges, over line breaks too', () => {
    expect(markHtml('ab\ncd', [{ start: 0, end: 1 }, { start: 3, end: 5 }])).toBe(`${mark(0, 'a')}b\n${mark(1, 'cd')}`)
    expect(markHtml('abc', [{ start: 0, end: 1 }, { start: 1, end: 3 }])).toBe(mark(0, 'a') + mark(1, 'bc'))
  })

  it('ignores empty ranges and ranges past the end', () => {
    expect(markHtml('abc', [{ start: 1, end: 1 }, { start: 9, end: 12 }])).toBe('abc')
  })
})

describe('splitHtmlLines', () => {
  it('closes and opens nested tokens at the line break', () => {
    expect(splitHtmlLines('<span class="a">x<span class="b">y\nz</span></span>\n')).toEqual([
      '<span class="a">x<span class="b">y</span></span>',
      '<span class="a"><span class="b">z</span></span>',
      ''
    ])
  })
})
