import { describe, expect, it } from 'vitest'
import { askForCard, askForPort, askToFix, askToFixMessage, errorLine, plainError, plainMessageError } from './index'

const NIL = "grafana.lua:10: attempt to index a non-table object(nil) with key 'summary'"

describe('the words about plugins', () => {
  it.each([
    [NIL, 'On this request the plugin looked for «summary» in a part that is not there.'],
    [NIL.replace('nil', 'string'), 'On this request the plugin looked for «summary» in a value that has no parts.'],
    ['stripe.lua:9: attempt to index a nil value', 'On this request the plugin looked into a part that is not there.'],
    ['p.lua:5: cannot perform concat operation between string and nil', 'On this request the plugin joined a text with a value that is not there.'],
    ['p.lua:5: cannot perform div operation between nil and number', 'On this request the plugin counted with a value that is not there.'],
    ['p.lua:5: attempt to compare number with nil', 'On this request the plugin compared with a value that is not there.'],
    ['paused for 30s after a failure (1 in a row): used more than 64 MB of memory', 'The plugin took too much memory.'],
    ['not run: 16 events already wait for the plugin', 'Too many requests were waiting for the plugin.'],
    ['not run: the plugin was busy with other events for 2s', 'Too many requests were waiting for the plugin.'],
    ['ran longer than 500ms', 'The plugin took too long.'],
    ['invoices.lua:4:7: syntax error', 'There is a mistake in its text.'],
    ['boom', '']
  ])('%s', (message, words) => {
    expect(plainError(message)).toBe(words)
  })

  const on = (line: string) => plainError(NIL, { source: `${'\n'.repeat(9)}${line}`, on: 'the last one' })

  it('names the missing part when the line leaves no doubt', () => {
    expect(on('rows[i] = { a.labels.zone, a.annotations.summary }')).toBe(
      'On the last one the plugin looked for «annotations.summary» and found no «annotations».'
    )
  })

  it.each(['local s = a.summary', 'x = a.first.summary .. a.second.summary', 'x = a.first.summary .. b.summary', 'x = list[1].summary', 'x = a["summary"] .. "--" -- a.b.summary', 'x = a.first[k] or a.b.summary', 'card.meta["summary"] = a.labels.summary', 'row[k] = a.labels.summary', 'a.b.summary = 1', ''])(
    'does not guess the part: %s',
    (line) => {
      expect(on(line)).toBe('On the last one the plugin looked for «summary» in a part that is not there.')
    }
  )

  it('a key of a new table is no doubt', () => {
    expect(on('rows[i] = { ["Summary"] = a.annotations.summary }')).toContain('found no «annotations»')
  })

  it.each(['queue-jobs', 'memory-alerts', 'timeouts'])('the name of the file is no reason: %s', (name) => {
    expect(plainError(`${name}.lua:5: boom`)).toBe('')
  })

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

  it.each([
    ['syslog.lua:21: not an RFC 5424 message', 'The plugin says: not an RFC 5424 message.'],
    [NIL, 'On this message the plugin looked for «summary» in a part that is not there.'],
    ['not run: 16 events already wait for the plugin', 'Too many messages were waiting for the plugin.'],
    ['the message is over 1024 KB', 'The message is over 1024 KB.']
  ])('a message on a port always has words: %s', (message, words) => {
    expect(plainMessageError(message)).toBe(words)
  })

  it('an agent gets the message or the port to work on', () => {
    expect(askToFixMessage({ plugin: 'syslog', message: 'boom', eventId: '50e1' })).toContain('could not read the message 50e1 on its port: boom.')
    expect(askForPort({ port: 4010, sender: ' ' })).toContain('Ask me what will send the messages')
  })
})

it('broken XML of a sender is no mistake in the text of the plugin', () => {
  const words = 'The XML that came is broken or cut off.'
  expect(plainError('the body: xml: XML syntax error on line 1: unexpected EOF')).toBe(words)
  expect(plainMessageError('reports.lua:274: the report is not whole: xml: XML syntax error on line 9: unexpected EOF')).toBe(words)
})
