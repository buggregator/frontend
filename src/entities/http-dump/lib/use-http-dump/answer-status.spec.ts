import { describe, expect, it } from 'vitest'
import { httpDumpProxyCutMock, httpDumpProxyJsonMock } from '../../mocks'
import type { HttpDump, HttpDumpResponse } from '../../types'
import { httpDumpSummary } from '../http-dump-summary'
import { answerStatus, cutReason } from './answer-status'
import { normalizeHttpDumpEvent } from './normalize-http-dump-event'

const answer = (status_code: number, by?: 'server' | 'client'): HttpDumpResponse => ({
  status_code,
  headers: {},
  body: 'par',
  ...(by && { cut: { by, error: 'unexpected EOF' } })
})
const labels = (mock: unknown) => normalizeHttpDumpEvent(mock as never).labels
const summary = (mock: { payload: unknown }) => httpDumpSummary(mock.payload as HttpDump)

describe('the status of an answer', () => {
  it.each([[200, 'ok'], [302, 'info'], [404, 'warn'], [500, 'err']] as const)('a whole %i: as it was', (code, tone) => {
    expect(answerStatus(answer(code))).toEqual({ text: String(code), tone })
  })

  it('one that broke off is not a plain 200', () => {
    expect(answerStatus(answer(200, 'server'))).toEqual({ text: '200, cut off', tone: 'err' })
    expect(answerStatus(answer(200, 'client'))).toEqual({ text: '200, cut off', tone: 'warn' })
  })

  it('the app that left does not make a 500 quieter', () => {
    expect(answerStatus(answer(500, 'client')).tone).toBe('err')
  })

  it('says who cut it', () => {
    expect(cutReason({ by: 'server', error: '' })).toContain('The API broke off')
    expect(cutReason({ by: 'client', error: '' })).toContain('The app left')
  })
})

describe('an answer that broke off, in the feed', () => {
  it('the label of the card', () => {
    expect(labels(httpDumpProxyCutMock)).toContainEqual({ text: '200, cut off', color: 'red' })
    expect(labels(httpDumpProxyJsonMock)).toContainEqual({ text: '201', color: 'green' })
  })

  it('the summary line: the state and the error', () => {
    expect(summary(httpDumpProxyCutMock)).toMatchObject({
      state: '200, cut off', tone: 'err', line: 'through the proxy, 342 ms, unexpected EOF'
    })
    expect(summary(httpDumpProxyJsonMock)).toMatchObject({
      state: '201', tone: undefined, line: 'through the proxy, 342 ms'
    })
  })
})
