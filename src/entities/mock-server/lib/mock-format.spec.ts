import { describe, expect, it } from 'vitest'
import { delayText, formatJson, methodTone, statusTone, toCurl } from './mock-format'

describe('mock-format', () => {
  it('uses -700 text for light badges', () => {
    expect(methodTone('get')).toContain('text-green-700')
    expect(methodTone('ANY')).toContain('text-gray-700')
    expect(statusTone(404)).toContain('text-amber-700')
    expect(statusTone(502)).toContain('text-red-700')
  })

  it('prints delays', () => {
    expect(delayText(300)).toBe('300 ms')
    expect(delayText(1500)).toBe('1.5 s')
  })

  it('builds a cURL command without hop headers and with quoted body', () => {
    const curl = toCurl('http://localhost:8000', {
      // the HTTP dump keeps the URI without its leading slash and the query apart
      method: 'post', uri: 'mock/orders', body: `{"a":"it's"}`, query: { x: '1' },
      headers: { Host: ['localhost:8000'], 'Content-Type': ['application/json'] },
    })
    expect(curl).toBe(
      `curl -X POST 'http://localhost:8000/mock/orders?x=1' \\\n  -H 'Content-Type: application/json' \\\n  --data-raw '{"a":"it'\\''s"}'`
    )
  })

  it('the cURL command keeps the project, not what the server wrote into the request', () => {
    const headers = { 'X-Buggregator-Project': ['shop'], 'X-Buggregator-Detected-Type': ['http-dump'] }
    expect(toCurl('http://ui', { method: 'get', uri: '/mock/a', body: '', query: {}, headers })).toBe(
      "curl -X GET 'http://ui/mock/a' \\\n  -H 'X-Buggregator-Project: shop'"
    )
  })

  it('formats JSON or returns null', () => {
    expect(formatJson('{"a":1}')).toBe('{\n  "a": 1\n}')
    expect(formatJson('nope')).toBeNull()
  })
})
