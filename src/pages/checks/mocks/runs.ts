import type { PluginPayload } from '@/entities/plugin'
import type { Check, Run } from '../types'

// Answers of /api/plugin-series by the contract of #14328; the last run of
// «shop» and its card are real.
export const LAST_RUN = Date.parse('2026-12-31T10:27:00')
const MINUTE = 60_000

export const testRun = (i: number, over: { failed?: number; tests?: number; skipped?: number; seconds?: number; stored?: boolean } = {}): Run => {
  const { failed = 0, tests = 10, skipped = 0, seconds = 0.9, stored = true } = over
  return {
    event: `run-${i}`,
    stored,
    at: LAST_RUN - i * 7 * MINUTE,
    title: failed ? `shop: ${failed} of ${tests} tests failed` : `shop: ${tests} tests passed`,
    labels: [failed ? { text: 'failed', color: 'red' } : { text: 'passed', color: 'green' }, { text: 'tests' }],
    numbers: [
      { name: 'tests', value: tests }, { name: 'failed', value: failed },
      { name: 'skipped', value: skipped }, { name: 'seconds', value: seconds }
    ]
  }
}

export const lintRun = (i: number, errors = 0, warnings = 0): Run => ({
  event: `lint-${i}`,
  stored: true,
  at: LAST_RUN - i * 7 * MINUTE + 5000,
  title: errors + warnings ? `PHPStan: ${errors + warnings} problems in 2 files` : 'PHPStan: no problems',
  labels: errors ? [{ text: `${errors} error`, color: 'red' }] : [{ text: 'clean', color: 'green' }],
  numbers: [
    { name: 'problems', value: errors + warnings }, { name: 'errors', value: errors },
    { name: 'warnings', value: warnings }, { name: 'files', value: errors + warnings ? 2 : 0 }
  ]
})

const FAILED = [2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1, 2, 0, 1, 0, 1, 2, 1, 4, 0, 0, 1]

export const redRuns: Run[] = FAILED.map((failed, i) =>
  testRun(i, { failed, skipped: 1, seconds: Number((0.953 - i * 0.005).toFixed(3)), stored: i < 20 })
)

export const redCheck: Check = { project: 'default', plugin: 'reports', series: 'shop: shop', runs: 100, last: redRuns }
export const lintCheck: Check = {
  project: 'default', plugin: 'reports', series: 'shop: PHPStan', runs: 12,
  last: [4, 3, 3, 3, 0, 0, 0, 2, 2, 6, 6, 6].map((n, i) => lintRun(i, n))
}
// One run failed everything.
export const farCheck: Check = {
  project: 'default', plugin: 'reports', series: 'orders: orders', runs: 14,
  last: Array.from({ length: 14 }, (_, i) =>
    testRun(100 + i, { tests: 2000, failed: { 5: 400, 7: 3, 9: 1 }[i] ?? 0, seconds: 1.1 + (i % 4) * 0.05 })
  )
}
export const oneRunCheck: Check = { project: 'default', plugin: 'reports', series: 'PHPStan', runs: 1, last: [lintRun(50)] }

export const redCard: PluginPayload = {
  plugin: 'reports',
  title: 'shop: 2 of 10 tests failed',
  labels: [{ text: 'failed', color: 'red' }, { text: 'tests' }, { text: '953 ms' }],
  blocks: [
    { type: 'keyvalue', items: [{ key: 'Tests', value: '10' }, { key: 'Failed', value: '2' }] },
    {
      type: 'code',
      title: 'Shop\\Tests\\CartTest::testDiscountIsInPercent',
      code: 'A discount of 10 means 10 percent\nFailed asserting that 490 is identical to 450.\n\n/app/tests/CartTest.php:33'
    },
    {
      type: 'code',
      title: 'Shop\\Tests\\CartTest::testNames',
      code: 'TypeError: Shop\\Cart::names(): Return value must be of type string, array returned\n\n/app/src/Cart.php:28'
    },
    { type: 'table', title: 'Slowest tests', columns: ['Time', 'Test', 'File'], rows: [['700 ms', 'CartTest::testSlowExport', '/app/tests/CartTest.php:54']] }
  ]
}

export const lintCard: PluginPayload = {
  plugin: 'reports',
  title: 'PHPStan: 4 problems in 2 files',
  labels: [{ text: '4 error', color: 'red' }, { text: 'linter' }],
  blocks: [
    { type: 'table', title: 'By kind', columns: ['Count', 'Rule'], rows: [['4', 'return.type']] },
    {
      type: 'table',
      title: 'Problems: 2 of 2',
      columns: ['Place', 'Level', 'Message', 'Rule'],
      rows: [
        ['src/Cart.php:28', 'error', 'Method Shop\\Cart::names() should return string but returns list.', 'return.type'],
        ['src/Cart.php:31', 'warning', 'Access to an undefined property Shop\\Cart::$itmes.', 'property.notFound']
      ]
    }
  ]
}
