import { describe, expect, it } from 'vitest'
import { missingFieldName, savesParts, smsFacts } from './sms-facts'

const facts = (message: string, from = 'AcmeBank') => smsFacts({ from, message })

describe('smsFacts: code', () => {
  it.each([
    ['482913 is your AcmeBank code.', '482913'],
    ['Your PIN: 1234', '1234'],
    ['Ваш код 730518, никому не говорите', '730518'],
    ['Пароль: 55667788', '55667788'],
    ['Order 44170 is ready. Your code is 9921.', '9921'],
    ['Use code 7731 at https://shop.example/20261223', '7731']
  ])('%s', (text, code) => {
    expect(facts(text).code?.value).toBe(code)
  })

  it.each([
    ['an order number without the word', 'Your order 44170 is on its way'],
    ['the word inside another word', 'Shopping 44170 from the barcoded shelf'],
    ['digits only in a link', 'Get a code: https://shop.example/123456'],
    ['too short or too long', 'code 123 or 123456789']
  ])('no code: %s', (_, text) => {
    expect(facts(text).code).toBeNull()
  })

  it('reads the site of the last line, and where the code is met first', () => {
    const { code } = facts('482913 is your code.\n\n@bank.example #482913')
    expect(code).toEqual({ value: '482913', at: 0, site: 'bank.example' })
    expect(facts('482913 is your code').code?.site).toBe('')
    expect(facts('482913 is your code\n@bank.example #111111 is odd').code?.site).toBe('')
  })
})

describe('smsFacts: links, template, sender', () => {
  it('finds links without the full stop after them', () => {
    expect(facts('See http://shop.example/t/8F. Or (https://a.example/b)').links).toEqual([
      'http://shop.example/t/8F',
      'https://a.example/b'
    ])
    expect(facts('javascript:alert(1) ftp://x.example').links).toEqual([])
  })

  it('finds variables the app did not fill, each once', () => {
    expect(facts('Hi {{ name }}, ${total} for {{ name }}').unfilled).toEqual(['{{ name }}', '${total}'])
    expect(facts('{ name } {{}} $5').unfilled).toEqual([])
  })

  it('stays quick on a long text of open braces', () => {
    const start = performance.now()
    facts('{{'.repeat(50_000))
    expect(performance.now() - start).toBeLessThan(1000)
  })

  it.each([
    ['AcmeBank', 'name'],
    ['Банк', 'name'],
    ['+15005550006', 'number'],
    ['', 'none'],
    [' ', 'none']
  ])('sender «%s» is %s', (from, kind) => {
    expect(facts('Hi', from).sender).toBe(kind)
  })

  it('warns about parts only when plain characters save one', () => {
    expect(savesParts(facts('Can’t'))).toBe(false)
    expect(savesParts(facts(`Can’t ${'a'.repeat(100)}`))).toBe(true)
  })

  it('survives a payload without text and sender', () => {
    const empty = smsFacts({} as { from: string; message: string })
    expect(empty).toMatchObject({ code: null, links: [], unfilled: [], sender: 'none' })
  })

  it('reads «either field» warnings', () => {
    expect(missingFieldName('From|MessagingServiceSid')).toBe('From or MessagingServiceSid')
  })
})
