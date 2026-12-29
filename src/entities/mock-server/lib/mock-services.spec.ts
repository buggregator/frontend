import { describe, expect, it } from 'vitest'
import { openaiMock, ruleMock, stripeMock } from '../mocks'
import { operationKey } from './mock-operations'
import { agentSentence, basePathOf, failureOf, missingTokenRule, sampleRule, serviceOfGroup, serviceSnippet } from './mock-services'
import { MockApiError } from './use-mock-requests'

const chat = ruleMock('POST /v1/chat/completions', { group: 'openapi:OpenAI' })
const paypal = { ...stripeMock, id: 'paypal', name: 'PayPal Orders', operations: ['POST /v2/checkout/orders'] }

describe('operationKey', () => {
  it('is the same whatever the parameters are called', () => {
    expect(operationKey('get', '/v1/customers/{id}')).toBe(operationKey('GET', '/v1/customers/{customer}/'))
    expect(operationKey('GET', '/M/{Sid}.json')).toBe('GET /M/{}.json')
  })
})

describe('serviceSnippet', () => {
  it('points the client at the mock with the base path the import used', () => {
    expect(basePathOf(openaiMock, [chat])).toBe('/v1')
    expect(serviceSnippet('http://h:8000', '/v1', openaiMock).code).toBe('OPENAI_BASE_URL=http://h:8000/mock/v1')
    expect(serviceSnippet('http://h:8000', '', stripeMock).code).toContain("'api_base' => 'http://h:8000/mock'")
  })

  it('shows the plain address where no client was tried', () => {
    expect(serviceSnippet('http://h:8000', '', paypal)).toMatchObject({ title: 'base URL', code: 'http://h:8000/mock' })
    expect(serviceSnippet('http://h:8000', '/api').code).toBe('http://h:8000/mock/api')
  })
})

describe('sampleRule', () => {
  it('takes the usual call of the service, else one that needs nothing', () => {
    const intents = ruleMock('POST /v1/payment_intents')
    const customers = ruleMock('POST /v1/customers')
    expect(sampleRule([customers, intents], stripeMock)).toBe(intents)
    expect(sampleRule([ruleMock('GET /a/{id}'), customers], stripeMock)).toBe(customers)
    expect(sampleRule([{ ...intents, enabled: false }], stripeMock)).toBeUndefined()
  })
})

describe('missingTokenRule', () => {
  it('is offered for PayPal until the rule is there', () => {
    expect(missingTokenRule([], paypal)).toMatchObject({ method: 'POST', path: '/v1/oauth2/token' })
    expect(missingTokenRule([ruleMock('POST /v1/oauth2/token')], paypal)).toBeNull()
    expect(missingTokenRule([], stripeMock)).toBeNull()
  })
})

it('names the service of a group', () => {
  expect(serviceOfGroup([stripeMock, openaiMock], 'openapi:OpenAI')).toBe(openaiMock)
  expect(serviceOfGroup([stripeMock], '')).toBeUndefined()
})

it('asks the agent for a service by its methods', () => {
  expect(agentSentence(stripeMock)).toContain('mock Stripe: customers, payment intents')
  expect(agentSentence()).toContain('Look which outside APIs')
})

describe('failureOf', () => {
  const said = (service: string) => failureOf(new MockApiError('invalid', 422, { service })).kind
  it.each([
    ['download: Get "https://x": dial tcp: lookup x: no such host', 'offline'],
    ['download: Get "https://x": context deadline exceeded', 'silent'],
    ['download: x answered 503', 'other'],
    ['download: Get "http://x": dial tcp: address not allowed: private', 'other'],
    ['download by url is off (mocks_openapi_fetch: off); give the spec text', 'off']
  ])('%s → %s', (message, kind) => expect(said(message)).toBe(kind))

  it('a full project, and a server that does not answer', () => {
    expect(failureOf(new MockApiError('no', 422, { project: 'at most 500' })).kind).toBe('full')
    expect(failureOf(new TypeError('Failed to fetch')).message).toContain('Buggregator does not answer')
  })
})
