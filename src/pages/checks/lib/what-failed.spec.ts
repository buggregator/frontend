import { expect, it } from 'vitest'
import { lintCard, lintRun, redCard, testRun } from '../mocks/runs'
import { askToMakeGreen, failuresCount, failuresOf } from './what-failed'

it('failed tests: the titled codes, not the slow ones', () => {
  expect(failuresOf(redCard)).toEqual([
    { name: 'Shop\\Tests\\CartTest::testDiscountIsInPercent', text: 'A discount of 10 means 10 percent · Failed asserting that 490 is identical to 450.' },
    { name: 'Shop\\Tests\\CartTest::testNames', text: 'TypeError: Shop\\Cart::names(): Return value must be of type string, array returned · /app/src/Cart.php:28' }
  ])
})

it('problems of a linter, findings of a scanner, blocks of a newer server', () => {
  expect(failuresOf(lintCard)).toEqual([
    { name: 'src/Cart.php:28', text: 'Method Shop\\Cart::names() should return string but returns list.' },
    { name: 'src/Cart.php:31', text: 'Access to an undefined property Shop\\Cart::$itmes. (warning)' }
  ])
  expect(failuresOf({ blocks: [{ type: 'text', title: 'high · CVE-1 · go.mod', text: 'Update it' }, { type: 'graph', title: 'x' }] }))
    .toEqual([{ name: 'high · CVE-1 · go.mod', text: 'Update it' }])
})

it('the card holds the first 400, the run knows how many there are', () => {
  const rows = Array.from({ length: 400 }, () => ({ name: 'a.php:1', text: '' }))
  expect(failuresCount(lintRun(0, 990, 10), rows)).toBe(1000)
  expect(failuresCount(testRun(0, { failed: 2 }), rows.slice(0, 2))).toBe(2)
  expect(failuresCount({ ...testRun(0), numbers: [] }, rows.slice(0, 3))).toBe(3)
})

it('for an agent: what failed in words, at most ten, and where the whole report is', () => {
  const failures = Array.from({ length: 12 }, (_, i) => ({ name: `test${i}`, text: 'no' }))
  const text = askToMakeGreen({ name: 'shop: shop', result: '12 of 20 tests failed', failures, total: 1000, event: 'abc' })
  expect(text).toContain('"shop: shop" is red: 12 of 20 tests failed.')
  expect(text).toContain('- test9: no\n- and 990 more')
  expect(text).toContain('the event abc in Buggregator')
  // The card is cleared: no word of it.
  expect(askToMakeGreen({ name: 'a', result: '1 failed', failures: [], total: 1 })).not.toMatch(/event|What failed/)
})
