import { describe, expect, it } from 'vitest'
import { askForCard, askToFix, errorLine, plainError } from './index'

const NIL = "grafana.lua:10: attempt to index a non-table object(nil) with key 'summary'"

describe('the words about plugins', () => {
  it.each([
    [NIL, 'The plugin reads «summary» from a part that this request does not have.'],
    [NIL.replace('nil', 'string'), 'The plugin reads «summary» from a part that is something else in this request.'],
    ['stripe.lua:9: attempt to index a nil value', 'The plugin reads a part that this request does not have.'],
    ['ran longer than 500ms', 'The plugin took too long.'],
    ['invoices.lua:4:7: syntax error', 'There is a mistake in its text.'],
    ['boom', '']
  ])('%s', (message, words) => {
    expect(plainError(message)).toBe(words)
  })

  const on = (line: string) => plainError(NIL, { source: `${'\n'.repeat(9)}${line}`, who: 'The last one' })

  it('names the missing part when the line leaves no doubt', () => {
    expect(on('rows[i] = { a.labels.zone, a.annotations.summary }')).toBe(
      'The last one has no «annotations», and the plugin reads «annotations.summary».'
    )
  })

  it.each(['local s = a.summary', 'x = a.first.summary .. a.second.summary', 'x = a.first.summary .. b.summary', 'x = list[1].summary', ''])(
    'does not guess the part: %s',
    (line) => {
      expect(on(line)).toBe('The plugin reads «summary» from a part that the last one does not have.')
    }
  )

  it('the line of the file, when the message names one', () => {
    expect(errorLine(NIL)).toBe(10)
    expect(errorLine('invoices.lua:4:7: syntax error')).toBe(4)
    expect(errorLine('ran longer than 500ms')).toBeNull()
  })

  it('an agent gets the request, the message and what to do last', () => {
    expect(askToFix({ plugin: 'grafana', message: NIL, eventId: 'b41f' })).toBe(
      `The Buggregator plugin "grafana" failed on the request b41f: ${NIL}. Fix the plugin, try it on this request and show me the card. Then save it.`
    )
    expect(askToFix({ plugin: 'grafana', message: NIL })).toContain('failed: grafana.lua')
    expect(askForCard({ eventId: '7d8c', method: 'POST', path: '/webhooks/orders', name: 'orders' })).toContain('7d8c (POST /webhooks/orders)')
  })
})
