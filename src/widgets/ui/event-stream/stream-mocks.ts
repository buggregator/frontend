import type { SentryTrace } from '@/entities/sentry/types'
import type { ServerEvent } from '@/shared/types'

// The shop Northwind of the design: what its requests sent in some minutes.
export const streamAt = Math.floor(Date.now() / 1000) - 600

let n = 0
const event = (type: string, after: number, trace: string | undefined, payload: unknown): ServerEvent<unknown> => ({
  uuid: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  type,
  project: 'default',
  timestamp: streamAt + after,
  payload,
  ...(trace ? { facets: { trace: [trace] } } : {})
})

export const errorEvent = (after: number, trace: string | undefined, type: string, value: string, code = '') =>
  event('sentry', after, trace, {
    level: 'error',
    exception: {
      values: [{ type, value, stacktrace: { frames: [{ filename: 'src/Payment.php', lineno: 64, in_app: true, context_line: code }] } }]
    }
  })
export const logEvent = (after: number, trace: string | undefined, message: string, level = 200) =>
  event('monolog', after, trace, {
    message, level, level_name: level >= 400 ? 'ERROR' : level >= 300 ? 'WARNING' : 'INFO',
    channel: 'shop', context: {}, extra: {}, datetime: ''
  })
export const mailEvent = (after: number, trace: string | undefined, subject: string, to = 'anna@example.com') =>
  event('smtp', after, trace, { subject, from: [{ email: 'orders@northwind.example' }], to: [{ email: to }] })
export const dumpEvent = (after: number, trace: string | undefined, label: string | null, value: string, line = 25) =>
  event('var-dump', after, trace, {
    payload: { type: 'string', label, value },
    context: { source: { file: '/app/src/Cart.php', line } }
  })
export const callEvent = (after: number, trace: string | undefined, uri: string, status: number, took: number) =>
  event('http-dump', after, trace, {
    received_at: '', host: 'payments:443', proxy: true, scheme: 'https', duration_ms: took,
    request: { method: 'POST', uri, headers: {}, body: '', query: {}, post: {}, cookies: {} },
    response: { status_code: status, headers: {}, body: '' }
  })

const times = <T>(count: number, one: (i: number) => T) => Array.from({ length: count }, (_, i) => one(i))

/** The newest first, as the feed gives them. */
export const streamEvents = (): ServerEvent<unknown>[] =>
  [
    dumpEvent(0, 'cart', 'Cart total', '139.20 EUR', 27),
    dumpEvent(0.1, 'cart', '$prices', 'array:3 ["shirt" => 3900, "mug" => 1210]'),
    logEvent(20, 'checkout', 'Checkout started for order NW-20418'),
    callEvent(21, 'checkout', '/charges', 504, 5000),
    logEvent(23, 'checkout', 'payments is slow: no answer after 3 s', 300),
    errorEvent(25, 'checkout', 'App\\Payment\\PaymentTimeout', 'No answer from payments after 5.00 s', "throw new PaymentTimeout('No answer');"),
    logEvent(25.1, 'checkout', 'Payment failed for NW-20418', 400),
    mailEvent(26, 'checkout', 'Your payment did not go through'),
    ...times(214, (i) => dumpEvent(100 + i / 1000, 'orders', '$order->lines', i % 9 ? '[]' : 'array:1 ["sku" => "MUG-02"]', 44)),
    ...times(18, (i) => mailEvent(101 + i / 10, 'orders', `Your order NW-204${11 + i} is on its way`, `buyer${i}@example.com`)),
    ...times(12, (i) => logEvent(103 + i / 10, 'orders', `Order ${i} shown`)),
    callEvent(104, 'orders', '/stock', 200, 41),
    errorEvent(104.2, 'orders', 'StockWarning', 'Stock is older than 5 min'),
    mailEvent(200, undefined, 'Invoice for your order NW-20418'),
    logEvent(220, undefined, 'Payment provider is unreachable', 400),
    errorEvent(260, 'untraced', 'QueryException', "Duplicate entry 'NW-20418'"),
    logEvent(595, 'import', 'Import started, 4,000 rows'),
    dumpEvent(599, 'import', '$row', 'array:3 ["sku" => "SHOE-39"]', 61)
  ].reverse()

const trace = (id: string, name: string, op: string, ms: number, root = 'ok') =>
  ({ trace_id: id, transaction_id: id, transaction_name: name, op, status: root, root_status: root, duration_ms: ms, span_count: 3, error_count: 0, received_at: '', preview_spans: [] }) as SentryTrace

/** `import` is not among them: it still runs. */
export const streamTraces = [
  trace('cart', 'GET /cart', 'http.server', 64),
  trace('checkout', 'POST /api/checkout', 'http.server', 5148, 'internal_error'),
  trace('orders', 'App\\Jobs\\SendShippingMails', 'queue.process', 4240)
]
