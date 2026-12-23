import { describe, expect, it } from 'vitest'
import { xdebugModeText } from './xdebug-mode-text'

describe('xdebugModeText', () => {
  it('says who drives without sounding like a failure', () => {
    const auto = xdebugModeText('auto', '9004', 'your breakpoints')
    expect(auto).toEqual({ mode: 'Auto', text: 'your IDE drives when it listens on port 9004; otherwise Buggregator pauses at your breakpoints and you step here.' })
    expect(auto.text).not.toMatch(/no IDE/i)
  })

  it('describes standalone and proxy, and treats an older server as proxy', () => {
    expect(xdebugModeText('standalone', '9004', 'your 2 saved breakpoints').text)
      .toBe('Buggregator pauses at your 2 saved breakpoints and you step here.')
    expect(xdebugModeText('proxy', '9004', '')).toEqual({ mode: 'Proxy', text: 'Buggregator passes each session to your IDE on port 9004.' })
    expect(xdebugModeText(undefined, '9004', '').mode).toBe('Proxy')
  })
})
