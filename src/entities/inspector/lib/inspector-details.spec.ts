import { describe, expect, it } from 'vitest'
import type { Inspector } from '../types'
import { contextParts, cookieRows, errorsOf, hostText, inspectorLabels, requestRows, responseRows, resultOf } from './inspector-details'

const base = { model: 'transaction', type: 'request', name: 'GET /', hash: 'h', duration: 111.06, timestamp: 1, host: { hostname: 'shop', ip: '172.17.0.7', os: 'Linux' } }
const of = (more = {}, ...rest: object[]) => [{ ...base, ...more }, ...rest] as unknown as Inspector

describe('resultOf', () => {
  it.each([
    [{ result: '200' }, '200', 'ok'],
    [{ result: '404' }, '404', 'err'],
    [{ result: '503' }, '503', 'err'],
    [{ result: 'error' }, 'error', 'err'],
    [{ result: 'ERROR' }, 'ERROR', 'err'],
    [{ result: 'success' }, 'success', 'ok'],
    [{}, 'success', 'ok'],
    [{ result: 'queued' }, 'queued', undefined]
  ])('%o', (more, text, tone) => {
    expect(resultOf(of(more))).toEqual({ text, tone })
  })
})

describe('rows of the page', () => {
  const http = {
    request: { method: 'POST', version: '/1.1', socket: { remote_address: '172.17.0.1' }, cookies: { theme: 'dark' }, headers: { host: ['shop.test'], accept: '*/*' } },
    url: { protocol: 'https', port: 8080, path: '/index.php', search: '?a=1', full: 'https://shop.test/cart?a=1' }
  }

  it('shows the request with all that was sent about its address', () => {
    expect(requestRows(of({ http }))).toEqual([
      { label: 'POST', value: 'https://shop.test/cart?a=1' },
      { label: 'From', value: '172.17.0.1' },
      { label: 'Served by', value: '/index.php, port 8080, https' },
      { label: 'Query', value: 'a=1' },
      { label: 'HTTP version', value: '1.1' },
      { label: 'host', value: 'shop.test' },
      { label: 'accept', value: '*/*' }
    ])
    expect(cookieRows(of({ http }))).toEqual([{ label: 'theme', value: 'dark' }])
  })

  it('has nothing to show for a command', () => {
    expect(requestRows(of())).toEqual([])
    expect(cookieRows(of())).toEqual([])
    expect(responseRows(of())).toEqual([])
  })

  it('shows the answer, a row for each value of a header', () => {
    const context = { Response: { status_code: 200, headers: { 'content-type': ['application/pdf'], 'set-cookie': ['a=1', 'b=2'] } } }
    expect(responseRows(of({ context }))).toEqual([
      { label: 'status', value: 200 },
      { label: 'content-type', value: 'application/pdf' },
      { label: 'set-cookie', value: 'a=1' },
      { label: 'set-cookie', value: 'b=2' }
    ])
  })

  it('survives headers that are null and a version that is a number', () => {
    const odd = { ...http, request: { ...http.request, version: 1.1, headers: null } }
    expect(requestRows(of({ http: odd }))).toContainEqual({ label: 'HTTP version', value: '1.1' })
    expect(responseRows(of({ context: { Response: { status_code: 200, headers: null } } }))).toEqual([{ label: 'status', value: 200 }])
  })

  it('shows the version and charset of an answer, and one that is only text', () => {
    const Response = { status_code: 200, version: '1.1', charset: 'UTF-8' }
    expect(responseRows(of({ context: { Response } })).map((r) => r.value)).toEqual([200, '1.1', 'UTF-8'])
    expect(contextParts(of({ context: { Response } }))).toEqual([])
    expect(contextParts(of({ context: { Response: 'OK' } }))).toEqual([{ title: 'Response', value: 'OK' }])
  })

  it('keeps the rest of the context, without the empty and the answer', () => {
    const context = { 'Request Body': [], Response: { status_code: 200 }, 'Response Body': null, Command: { arguments: { command: 'orders:export' } } }
    expect(contextParts(of({ context }))).toEqual([{ title: 'Command', value: { arguments: { command: 'orders:export' } } }])
  })

  it('names the host, and the errors it caught', () => {
    expect(hostText(of())).toBe('shop, 172.17.0.7, Linux')
    const error = { model: 'error', message: 'Out of memory', class: 'FatalError', file: '/app/a.php', line: 17 }
    expect(errorsOf(of({}, error))).toEqual([{ message: 'Out of memory', name: 'FatalError', place: '/app/a.php:17' }])
  })

  it('says beside the type what it was and how it ended', () => {
    expect(inspectorLabels(of({ result: '500' }))).toEqual(['request', { text: '500', color: 'red' }])
    expect(inspectorLabels(of({ type: 'command', result: 'ERROR' }))).toEqual(['command', { text: 'ERROR', color: 'red' }])
    expect(inspectorLabels(of({ result: '200' }))).toEqual(['request', { text: '200', color: 'green' }])
  })
})
