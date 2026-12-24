import { describe, expect, it } from 'vitest'
import type { CspReport } from '../types'
import { cspLabels, isCspViolation, isReportOnly, pageText, reportTitle, sourceText } from './csp-report'

const report = (over: Partial<CspReport> = {}): CspReport => ({
  type: 'csp-violation',
  url: 'http://shop.test/checkout?step=2',
  user_agent: 'Chrome',
  directive: 'script-src-elem',
  blocked: 'https://cdn.example.com/lib.js',
  disposition: 'enforce',
  source_file: '',
  line: 0,
  column: 0,
  sample: '',
  policy: '',
  message: '',
  id: '',
  ...over
})

describe('csp-report words', () => {
  it.each([
    ['a file of another site', report(), 'A script from cdn.example.com/lib.js was blocked'],
    ['a bare origin', report({ directive: 'font-src', blocked: 'https://fonts.example.com/' }), 'A font from fonts.example.com was blocked'],
    ['a request', report({ directive: 'connect-src', blocked: 'https://api.test/v1' }), 'A request to api.test/v1 was blocked'],
    ['a form', report({ directive: 'form-action', blocked: 'https://pay.test/' }), 'A form sent to pay.test was blocked'],
    ['an inline script', report({ blocked: 'inline' }), 'An inline script was blocked'],
    ['an inline style', report({ directive: 'style-src-elem', blocked: 'inline' }), 'An inline style was blocked'],
    ['a handler in an attribute', report({ directive: 'script-src-attr', blocked: 'inline' }), 'An inline event handler was blocked'],
    ['eval', report({ directive: 'script-src', blocked: 'eval' }), 'eval() was blocked'],
    ['the name of a scheme', report({ directive: 'img-src', blocked: 'data' }), 'An image from data: was blocked'],
    ['only reported', report({ blocked: 'inline', disposition: 'report' }), 'An inline script would be blocked'],
    ['a directive we do not know', report({ directive: 'new-src', blocked: 'https://a.test/x' }), 'a.test/x was blocked by new-src'],
    ['nothing blocked', report({ blocked: '' }), 'The page broke script-src-elem'],
    ['a deprecation', report({ type: 'deprecation', directive: '', blocked: '', message: 'unload is deprecated.' }), 'unload is deprecated'],
    ['a report without a message', report({ type: 'intervention', directive: '', blocked: '' }), 'intervention']
  ])('titles %s', (_, r, title) => {
    expect(reportTitle(r)).toBe(title)
  })

  it('shows a page without its scheme, a broken URL as is', () => {
    expect(pageText('not a url')).toBe('not a url')
    expect(pageText('http://shop.test/checkout?step=2')).toBe('shop.test/checkout?step=2')
    expect(pageText(undefined)).toBe('')
  })

  it('tells report-only from enforced, and CSP from other reports', () => {
    expect(isReportOnly(report({ disposition: 'report' }))).toBe(true)
    expect(isReportOnly(report())).toBe(false)
    expect(isCspViolation(report({ type: 'deprecation', directive: '' }))).toBe(false)
    expect(isCspViolation(report({ type: '', directive: 'img-src' }))).toBe(true)
  })

  it('joins the source file with line and column', () => {
    expect(sourceText(report({ source_file: 'http://shop.test/app.js', line: 10, column: 4 }))).toBe('http://shop.test/app.js:10:4')
    expect(sourceText(report({ source_file: 'app.js', line: 3 }))).toBe('app.js:3')
    expect(sourceText(report())).toBe('')
  })

  it('says beside the type what happened and by which rule, each once', () => {
    const reports = [report(), report({ blocked: 'inline' }), report({ disposition: 'report', directive: 'img-src' }), report({ type: 'deprecation', directive: '' })]
    expect(cspLabels(reports)).toEqual([
      { text: 'blocked', color: 'red' },
      { text: 'report-only', color: 'amber' },
      { text: 'deprecation', color: 'amber' },
      'script-src-elem',
      'img-src'
    ])
    expect(cspLabels([])).toEqual([])
  })
})
