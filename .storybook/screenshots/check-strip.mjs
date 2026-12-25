/* global document */
/**
 * The icons of the folded menu of «Calm» stand on one line, whatever number is
 * hidden beside them (#12692). Fails when one stands aside.
 *
 * Usage: node .storybook/screenshots/check-strip.mjs [storybook-url]
 */
import { chromium } from 'playwright'

const STORYBOOK_URL = process.argv[2] || 'http://localhost:6006'
const STORY = `${STORYBOOK_URL}/iframe.html?id=widgets-shellcalm--folded&viewMode=story&globals=look:a`
const KINDS = ['sentry', 'smtp', 'sms', 'http-dump', 'ray', 'var-dump', 'monolog', 'profiler']

const CASES = [
  // The server says nothing: no numbers at all.
  { name: 'no numbers', count: null, height: 900 },
  { name: '9 of each', count: 9, height: 900 },
  { name: '999+ of each', count: 1500, height: 900 },
  { name: 'a low window, the list scrolls', count: 1500, height: 330 }
]

const centres = () => {
  const box = document.querySelector('.calm-menu__box')
  const left = box.getBoundingClientRect().left
  return [...box.querySelectorAll('.calm-menu__logo-mark, .calm-menu__project > :first-child, .calm-item__icon, .calm-menu__dot')]
    .filter((el) => el.checkVisibility() && el.getBoundingClientRect().width)
    .map((el) => {
      const { left: x, width } = el.getBoundingClientRect()
      const name = el.closest('a, button')?.getAttribute('aria-label') ?? el.getAttribute('title') ?? ''
      return { name, x: x + width / 2 - left }
    })
}

const check = async (browser, { name, count, height }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  await page.route(/\/api\//, (route) => {
    if (count === null) return route.abort()
    if (/\/api\/kinds/.test(route.request().url())) return route.fulfill({ json: { data: KINDS.map((kind) => ({ kind, count })) } })
    return route.fulfill({ json: { exceptions: count, traces: count, logs: count } })
  })

  try {
    await page.goto(STORY)
    await page.locator('.calm-menu--folded').waitFor()
    if (count) await page.locator(`[data-test=calm-errors][aria-label*="${count} in all"]`).waitFor({ state: 'attached' })

    const problems = []
    const measure = async (when) => {
      const found = await page.evaluate(centres)
      if (found.length < 12) problems.push(`${when}: only ${found.length} icons found`)
      const line = found[0]?.x
      for (const icon of found) if (Math.abs(icon.x - line) > 0.5) problems.push(`${when}: «${icon.name}» at ${icon.x} px, not ${line}`)
    }
    const setOpen = (isOpen) =>
      page.waitForFunction((wide) => {
        const { width } = document.querySelector('.calm-menu__box').getBoundingClientRect()
        return wide ? width === 264 : width === 56
      }, isOpen)

    await measure('folded')
    await page.mouse.move(28, 100)
    await setOpen(true)
    await page.mouse.move(800, 200)
    await setOpen(false)
    await measure('after the pointer')
    // From the logo on, past the link to the content.
    await page.locator('.calm-menu__logo a').focus()
    await page.keyboard.press('Tab')
    await setOpen(true)
    await page.evaluate(() => document.activeElement.blur())
    await setOpen(false)
    await measure('after the keyboard')
    return problems.map((problem) => `${name}, ${problem}`)
  } catch (error) {
    return [`${name}: ${error.message}`]
  } finally {
    await context.close()
  }
}

// With scrollbars: Playwright hides them, and one takes room from the icons.
const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] })
const problems = (await Promise.all(CASES.map((one) => check(browser, one)))).flat()
await browser.close()

if (problems.length) {
  console.error(`The icons of the folded menu are not on one line:\n${problems.join('\n')}`)
  process.exit(1)
}
console.log(`The icons of the folded menu are on one line, ${CASES.length} cases.`)
