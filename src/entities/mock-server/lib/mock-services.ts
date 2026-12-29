import type { MockRule, MockRuleInput, MockService } from '../types'
import { operationKey } from './mock-operations'
import { emptyDraft } from './mock-rule'
import { MockApiError } from './use-mock-requests'

// The server's group of a service imported for every project.
export const serviceGroup = (service: MockService): string => `openapi:${service.name}`

export const serviceOfGroup = (services: MockService[], group = ''): MockService | undefined =>
  services.find((s) => serviceGroup(s) === group)

type ServiceHelp = {
  // How the client of the service takes another address. Only what was run
  // against the mock; the others show the plain address.
  snippet?: { title: string; language: string; code: (base: string) => string }
  // What to ask an AI agent for.
  say: string
  then: string
  // The rule a test request goes to.
  sample: string
}

const HELP: Record<string, ServiceHelp> = {
  stripe: {
    snippet: {
      title: 'php',
      language: 'php',
      code: (base) => `$stripe = new \\Stripe\\StripeClient([\n    'api_key'  => 'sk_test_123',\n    'api_base' => '${base}',\n]);`
    },
    say: 'customers, payment intents, checkout sessions and refunds',
    then: 'run one payment',
    sample: 'POST /v1/payment_intents'
  },
  openai: {
    snippet: { title: '.env', language: 'bash', code: (base) => `OPENAI_BASE_URL=${base}` },
    say: 'chat completions, responses and embeddings',
    then: 'ask it one question',
    sample: 'POST /v1/chat/completions'
  },
  paypal: { say: 'create, read, authorize and capture an order', then: 'pay for one order', sample: 'POST /v2/checkout/orders' },
  'paypal-payments': {
    say: 'authorizations, captures and refunds',
    then: 'refund one payment',
    sample: 'GET /v2/payments/captures/{}'
  },
  twilio: { say: 'messages and calls', then: 'send one SMS', sample: 'POST /2010-04-01/Accounts/{}/Messages.json' },
  sendgrid: { say: 'mail send', then: 'send one mail', sample: 'POST /v3/mail/send' },
  resend: { say: 'sending mail', then: 'send one mail', sample: 'POST /emails' },
  github: {
    snippet: { title: 'js', language: 'javascript', code: (base) => `const octokit = new Octokit({ baseUrl: '${base}' })` },
    say: 'repositories, issues and pull requests',
    then: 'open one issue',
    sample: 'GET /repos/{}/{}'
  },
  adyen: { say: 'payment methods, sessions and payments', then: 'run one payment', sample: 'POST /v71/sessions' },
  discord: { say: 'channel messages and webhooks', then: 'send one message', sample: 'POST /api/v10/channels/{}/messages' }
}

// The base path the import put in front of the spec's paths (`/v1` of OpenAI):
// what a rule has more than the operation it was made from. Only right after
// one press, which takes the usual methods; the list of methods names it.
export const basePathOf = (service: MockService, rules: MockRule[]): string => {
  for (const operation of service.operations) {
    const [method, path] = operation.split(' ')
    const rule = rules.find((r) => r.method === method && r.path.endsWith(path))
    if (rule) return rule.path.slice(0, -path.length)
  }
  return ''
}

export interface ServiceSnippet {
  title: string
  language: string
  code: string
}

// How the app is pointed at the mock. `origin`: this server, without a slash.
export const serviceSnippet = (origin: string, basePath: string, service?: MockService): ServiceSnippet => {
  const base = `${origin}/mock${basePath}`
  const snippet = service && HELP[service.id]?.snippet
  return snippet
    ? { title: snippet.title, language: snippet.language, code: snippet.code(base) }
    : { title: 'base URL', language: 'plaintext', code: base }
}

export const agentSentence = (service?: MockService): string => {
  if (!service) {
    return 'Look which outside APIs this app calls and mock them in Buggregator, only the methods we use. Point the app at the mocks, run it and show me the requests.'
  }
  const help = HELP[service.id]
  const what = help ? `: ${help.say}` : ''
  return `Use Buggregator to mock ${service.name}${what}. Point this app at the mock, ${help?.then ?? 'make one call'} and show me the requests.`
}

// The rule a test request goes to: the usual one of the service, else the
// first POST without parameters, else the first.
export const sampleRule = (rules: MockRule[], service?: MockService): MockRule | undefined => {
  const on = rules.filter((r) => r.enabled)
  const usual = service && HELP[service.id]?.sample
  return (
    on.find((r) => operationKey(r.method, r.path) === usual) ??
    on.find((r) => r.method === 'POST' && !r.path.includes('{')) ??
    on[0]
  )
}

// PayPal's SDKs ask for a token first, and no PayPal spec has that call.
const TOKEN_PATH = '/v1/oauth2/token'
export const missingTokenRule = (rules: MockRule[], service?: MockService): MockRuleInput | null => {
  if (!service?.id.startsWith('paypal') || rules.some((r) => r.path === TOKEN_PATH)) return null
  return {
    ...emptyDraft(),
    name: 'PayPal access token',
    method: 'POST',
    path: TOKEN_PATH,
    body: JSON.stringify({ access_token: 'test', token_type: 'Bearer', expires_in: 32400 }, null, 2)
  }
}

// Why a service or a spec gave no methods.
export type MockFailureKind = 'offline' | 'silent' | 'off' | 'full' | 'other'
export interface MockFailure {
  kind: MockFailureKind
  // the server's own words
  message: string
}

const failureKind = (message: string): MockFailureKind => {
  if (message.includes('mocks_openapi_fetch')) return 'off'
  if (!message.startsWith('download:')) return 'other'
  if (/deadline exceeded|timeout|timed out/i.test(message)) return 'silent'
  if (/no such host|server misbehaving|connection refused|unreachable|connection reset/i.test(message)) return 'offline'
  return 'other'
}

export const failureOf = (e: unknown): MockFailure => {
  if (e instanceof MockApiError) {
    if (e.fields.project) return { kind: 'full', message: e.fields.project }
    const message = Object.values(e.fields)[0] ?? e.message
    return { kind: failureKind(message), message }
  }
  // fetch itself failed: Buggregator is the one that does not answer.
  return { kind: 'other', message: 'Buggregator does not answer. Is the server running?' }
}
