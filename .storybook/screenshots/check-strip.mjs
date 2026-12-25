/* global document */
/**
 * The icons of a folded menu stand on one line, in «Calm» whatever number is
 * hidden beside them, in Classic also beside a scrollbar, where the numbers of
 * new events are whole (#12692). Fails when one stands aside.
 *
 * Usage: node .storybook/screenshots/check-strip.mjs [storybook-url]
 */
import { chromium } from 'playwright'

const STORYBOOK_URL = process.argv[2] || 'http://localhost:6006'
const storyUrl = (id, look) => `${STORYBOOK_URL}/iframe.html?id=${id}&viewMode=story&globals=look:${look}`
const KINDS = ['sentry', 'smtp', 'sms', 'http-dump', 'ray', 'var-dump', 'monolog', 'profiler']

const CASES = [
  // The server says nothing: no numbers at all.
  { name: 'no numbers', count: null, height: 900 },
  { name: '9 of each', count: 9, height: 900 },
  { name: '999+ of each', count: 1500, height: 900 },
  { name: 'a low window, the list scrolls', count: 1500, height: 330 }
]

const CALM = ['.calm-menu__box', '.calm-menu__logo-mark, .calm-menu__project > :first-child, .calm-item__icon, .calm-menu__dot']
const CLASSIC = ['.layout-sidebar', '.layout-sidebar__link-icon, .layout-sidebar__logo-icon']

const centres = ([menu, icons]) => {
  const box = document.querySelector(menu)
  const left = box.getBoundingClientRect().left
  return [...box.querySelectorAll(icons)]
    .filter((el) => el.checkVisibility() && el.getBoundingClientRect().width)
    .map((el) => {
      const { left: x, width } = el.getBoundingClientRect()
      const name = el.closest('a, button')?.getAttribute('aria-label') ?? el.getAttribute('title') ?? ''
      return { name, x: x + width / 2 - left }
    })
}

const asides = (found, when) => {
  if (found.length < 12) return [`${when}: only ${found.length} icons found`]
  const line = found[0].x
  return found.filter(({ x }) => Math.abs(x - line) > 0.5).map(({ name, x }) => `${when}: «${name}» at ${x} px, not ${line}`)
}

// Of the numbers in the list: past its edge, the ring of 2 px too.
const cutNumbers = () => {
  const list = document.querySelector('.layout-sidebar__scroll')
  const start = list.getBoundingClientRect().left + list.clientLeft
  const all = [...list.querySelectorAll('.layout-sidebar__new-count')]
  const cut = all.filter((el) => {
    const { left, right } = el.getBoundingClientRect()
    return left - 2 < start || right + 2 > start + list.clientWidth
  })
  return { all: all.length, cut: cut.map((el) => el.textContent), hasScrollbar: list.scrollHeight > list.clientHeight }
}

const checkClassic = async (browser, height) => {
  const name = `Classic, ${height} px high`
  const context = await browser.newContext({ viewport: { width: 1280, height } })
  const page = await context.newPage()
  await page.route(/\/api\//, (route) => route.abort())
  try {
    await page.goto(storyUrl('widgets-layoutsidebar--collapsed-new', 'today'))
    await page.locator('.layout-sidebar--collapsed .layout-sidebar__new-count').first().waitFor()
    const problems = asides(await page.evaluate(centres, CLASSIC), 'folded')
    const { all, cut, hasScrollbar } = await page.evaluate(cutNumbers)
    if (all < 6) problems.push(`only ${all} numbers found`)
    if (cut.length) problems.push(`numbers cut: ${cut.join(', ')}`)
    if (hasScrollbar !== height < 1000) problems.push(`scrolls: ${hasScrollbar}`)
    return problems.map((problem) => `${name}, ${problem}`)
  } catch (error) {
    return [`${name}: ${error.message}`]
  } finally {
    await context.close()
  }
}

const checkCalm = async (browser, { name, count, height }) => {
  const context = await browser.newContext({ viewport: { width: 1280, height } })
  const page = await context.newPage()
  await page.route(/\/api\//, (route) => {
    if (count === null) return route.abort()
    if (/\/api\/kinds/.test(route.request().url())) return route.fulfill({ json: { data: KINDS.map((kind) => ({ kind, count })) } })
    return route.fulfill({ json: { exceptions: count, traces: count, logs: count } })
  })

  try {
    await page.goto(storyUrl('widgets-shellcalm--folded', 'a'))
    await page.locator('.calm-menu--folded').waitFor()
    if (count) await page.locator(`[data-test=calm-errors][aria-label*="${count} in all"]`).waitFor({ state: 'attached' })

    const problems = []
    const measure = async (when) => problems.push(...asides(await page.evaluate(centres, CALM), when))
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
const checks = [...CASES.map((one) => checkCalm(browser, one)), ...[700, 1500].map((height) => checkClassic(browser, height))]
const problems = (await Promise.all(checks)).flat()
await browser.close()

if (problems.length) {
  console.error(`The folded menu is not in order:\n${problems.join('\n')}`)
  process.exit(1)
}
console.log(`The folded menu is in order, ${checks.length} cases.`)
