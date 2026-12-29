import type { MockOpenAPIOperation, MockRule, MockService } from './types'

// Data for the tests and stories of the services.
export const stripeMock: MockService = {
  id: 'stripe',
  name: 'Stripe',
  description: 'Payments, customers, checkout, subscriptions',
  url: 'https://raw.githubusercontent.com/stripe/openapi/master/latest/openapi.spec3.json',
  operations: ['POST /v1/customers', 'GET /v1/customers/{customer}', 'POST /v1/payment_intents']
}

export const openaiMock: MockService = {
  id: 'openai',
  name: 'OpenAI',
  description: 'Chat completions, responses, embeddings, images',
  url: 'https://raw.githubusercontent.com/openai/openai-openapi/main/openapi.json',
  operations: ['POST /chat/completions']
}

export const operationMock = (
  operation: string,
  summary = '',
  over: Partial<MockOpenAPIOperation> = {}
): MockOpenAPIOperation => {
  const [method, path] = operation.split(' ')
  return { operation, method, path, name: '', summary, tags: [], deprecated: false, recommended: false, ...over }
}

export const stripeOperationsMock: MockOpenAPIOperation[] = [
  operationMock('GET /v1/account', 'Retrieve account'),
  operationMock('GET /v1/customers', 'List all customers'),
  operationMock('POST /v1/customers', 'Create a customer', { recommended: true }),
  operationMock('GET /v1/customers/{customer}', 'Retrieve a customer', { recommended: true }),
  operationMock('POST /v1/payment_intents', 'Create a PaymentIntent', { recommended: true }),
  operationMock('POST /v1/refunds', 'Create a refund')
]

export const ruleMock = (operation: string, over: Partial<MockRule> = {}): MockRule => {
  const [method, path] = operation.split(' ')
  return {
    id: operation, project: '', name: '', method: method as MockRule['method'], path, status: 200, headers: {}, body: '{}',
    delay_ms: 0, enabled: true, position: 0, source: 'api', read_only: false, group: 'openapi:Stripe', ...over
  }
}
