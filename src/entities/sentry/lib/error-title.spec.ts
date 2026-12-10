import { describe, expect, it } from 'vitest'
import { errorText, errorTitle } from './error-title'

// server#546: a message event has no exception type, its text comes as
// `message`; an error with an exception may carry a log line there too.
describe('errorTitle / errorText', () => {
  it('an exception: its type and value, the message ignored', () => {
    const e = { exception_type: 'PaymentDeclinedException', exception_value: 'x', message: 'Payment failed' }
    expect(errorTitle(e)).toBe('PaymentDeclinedException')
    expect(errorText(e)).toBe('x')
    expect(errorText({ ...e, exception_value: '' })).toBe('')
  })

  it('a message event: its text', () => {
    const e = { exception_type: '', exception_value: '', message: 'Queue is stuck' }
    expect(errorTitle(e)).toBe('Queue is stuck')
    expect(errorText(e)).toBe('Queue is stuck')
  })

  it('an older server without message: the fallback', () => {
    expect(errorTitle({ exception_type: '' })).toBe('Error')
    expect(errorTitle({ exception_type: null }, 'Exception')).toBe('Exception')
    expect(errorText({ exception_type: '' })).toBe('')
  })
})
