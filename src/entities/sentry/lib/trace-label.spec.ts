import { describe, expect, it } from 'vitest'
import { spansLabel, splitRequest, traceLinkLabel, traceStatusTone } from './trace-label'

describe('spansLabel', () => {
  it.each([
    [1, '1 span'],
    [0, '0 spans'],
    [4, '4 spans']
  ])('%i → %s', (n, label) => {
    expect(spansLabel(n)).toBe(label)
  })
})

describe('traceLinkLabel', () => {
  it('says how many spans it opens, without the word of the card', () => {
    expect(traceLinkLabel(19)).toBe('Open, 19 spans')
    expect(traceLinkLabel(1)).toBe('Open, 1 span')
    expect(traceLinkLabel(0)).toBe('Open')
  })
})

describe('traceStatusTone', () => {
  it.each([
    ['ok', 'ok'],
    ['internal_error', 'error'],
    ['error', 'error'],
    ['unset', 'neutral'],
    ['', 'neutral'],
    [null, 'neutral']
  ])('%s → %s', (status, tone) => {
    expect(traceStatusTone(status)).toBe(tone)
  })
})

describe('splitRequest', () => {
  it('takes the HTTP method off the route', () => {
    expect(splitRequest('POST /checkout')).toEqual({ method: 'POST', route: '/checkout' })
  })

  it('a job or RPC name is all route', () => {
    expect(splitRequest('App\\Jobs\\SendInvoice')).toEqual({ method: '', route: 'App\\Jobs\\SendInvoice' })
  })
})
