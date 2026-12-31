import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { PluginFile } from '@/entities/plugin'
import { pluginFileMock } from '@/entities/plugin/mocks'
import { RouteName } from '@/shared/types'
import { farCheck, LAST_RUN, lintCheck, oneRunCheck, redCard, redCheck, redRuns, testRun } from '../../mocks/runs'
import type { Check } from '../../types'
import ChecksPage from './checks-page.vue'

type Handler = (ctx: unknown) => void
const live = vi.hoisted(() => ({ handlers: [] as [string, (ctx: unknown) => void][] }))
vi.mock('@/shared/lib/io/centrifuge', () => ({
  useCentrifuge: () => ({
    centrifuge: {
      state: 'connected',
      on: (name: string, h: Handler) => live.handlers.push([name, h]),
      removeListener: (_: string, h: Handler) => (live.handlers = live.handlers.filter(([, l]) => l !== h)),
      rpc: vi.fn()
    }
  })
}))
const publish = (event: string, project = 'default') =>
  live.handlers.forEach(([name, h]) => name === 'publication' && h({ channel: `events.project.${project}`, data: { event, data: { project } } }))

const reports: PluginFile = {
  ...pluginFileMock, name: 'reports', takes: { path: '/reports/{name}' },
  listen: { port: 4010, open: true, connections: 0, refused: 0 }
}
let checks: Check[]
let plugins: PluginFile[]
let isEnabled: boolean
let failing: string[]
let stored: string
let calls: { method: string; url: URL; body: unknown }[]

const json = (body: unknown, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status })
const answer = ({ method, url, body }: (typeof calls)[number]) => {
  const { pathname } = url
  if (failing.includes(`${method} ${pathname}`)) return json({ error: 'the database is locked' }, 500)
  if (pathname === '/api/plugin-series/runs') {
    return json({ runs: [...redRuns, ...Array.from({ length: 70 }, (_, i) => testRun(30 + i))] })
  }
  if (pathname === '/api/plugin-series') return method === 'DELETE' ? json(null, 204) : json({ series: checks })
  if (pathname === '/api/plugin-examples') return json({ examples: [{ name: 'reports', source: 'series = "shop"' }, { name: 'eslint', source: 'series = "ESLint"' }] })
  if (pathname === '/api/plugins' && method === 'POST') {
    const { example } = body as { example: string }
    const plugin = { ...reports, name: example }
    plugins = [...plugins.filter((p) => p.name !== example), plugin]
    return json(plugin)
  }
  if (pathname === '/api/plugins') return json({ enabled: isEnabled, dir: '/plugins', container: false, plugins })
  if (pathname.startsWith('/api/plugins/') && method === 'GET') return json({ ...plugins.find((p) => pathname.endsWith(p.name)), source: stored })
  if (pathname.startsWith('/api/event/')) return json({ uuid: 'run-0', type: 'plugin', payload: redCard })
  return json({})
}

let page: VueWrapper
const open = async (path = '/checks') => {
  const stub = { template: '<div/>' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/checks', name: RouteName.Checks, component: stub },
      { path: '/plugins', name: RouteName.Plugins, component: stub },
      { path: '/:type/:id', name: RouteName.EventPage, component: stub }
    ]
  })
  await router.push(path)
  page = mount(ChecksPage, { attachTo: document.body, global: { plugins: [router] } })
  await flushPromises()
  await flushPromises()
  return { page, router }
}
const t = (name: string) => page.find(`[data-test="${name}"]`)
const asked = (method: string, path: string) => calls.filter((c) => c.method === method && c.url.pathname === path)

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers({ now: LAST_RUN + 3 * 60_000, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; this.dispatchEvent(new Event('close')) }
  checks = [redCheck, lintCheck, farCheck, oneRunCheck]
  plugins = [reports]
  isEnabled = true
  failing = []
  stored = 'return {}'
  calls = []
  live.handlers = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
    const call = { method: init.method ?? 'GET', url: new URL(url, 'http://localhost'), body: init.body ? JSON.parse(String(init.body)) : null }
    calls.push(call)
    return answer(call)
  }))
})
afterEach(() => {
  page?.unmount()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the list and the check', () => {
  it('the first one is open: what is red, what changed, what failed', async () => {
    await open()
    expect(page.findAll('[data-test="check-row"]')).toHaveLength(4)
    expect(page.text()).toContain('2 red, 2 not')
    expect(t('check-result').text()).toBe('2 of 10 tests failed')
    expect(page.text()).toContain('1 more than the run before. Last green run: today 10:06, 3 runs ago.')
    expect(t('check-failures').text()).toContain('Failed asserting that 490 is identical to 450.')
  })

  it('a row opens its check and the address keeps it', async () => {
    const { router } = await open()
    await page.findAll('[data-test="check-row"]')[1].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.check).toBe('default/reports/shop: PHPStan')
    expect(t('check-result').text()).toBe('4 errors')
  })

  it('a check that is not there says so', async () => {
    await open('/checks?check=default/reports/gone')
    expect(t('check-gone').exists()).toBe(true)
  })

  it('one run: no chart yet', async () => {
    checks = [oneRunCheck]
    await open()
    expect(t('run-chart-errors').exists()).toBe(false)
    expect(page.text()).toContain('One run so far')
  })
})

describe('the history', () => {
  it('a hundred runs are asked for, the table shows ten until asked', async () => {
    await open()
    expect(asked('GET', '/api/plugin-series/runs')).toHaveLength(0)
    expect(page.findAll('[data-test="run-row"]')).toHaveLength(10)
    await t('span-100').trigger('click')
    await flushPromises()
    expect(asked('GET', '/api/plugin-series/runs')[0].url.search).toContain('series=shop%3A+shop&limit=100')
    expect(t('run-chart-failed').findAll('[data-test="run-bar"]')).toHaveLength(100)
    await t('runs-all').trigger('click')
    await flushPromises()
    expect(page.findAll('[data-test="run-row"]')).toHaveLength(100)
  })

  it('earlier runs that did not load are no trouble for the last 30', async () => {
    failing = ['GET /api/plugin-series/runs']
    await open()
    await t('span-100').trigger('click')
    await flushPromises()
    expect(page.text()).toContain('Could not load the earlier runs')
    await t('span-30').trigger('click')
    await flushPromises()
    expect(page.text()).not.toContain('Could not load')
  })

  it('one run with 400 failures is cut and says its number', async () => {
    checks = [farCheck]
    await open()
    const chart = t('run-chart-failed')
    expect(chart.findAll('[data-test="run-bar-cut"]')).toHaveLength(1)
    expect(chart.text()).toContain('400')
  })

  it('the arrow keys pick a run; a cleared card is not linked', async () => {
    await open()
    const chart = t('run-chart-failed')
    await chart.trigger('keydown', { key: 'ArrowLeft' })
    expect(t('check-picked').find('a').attributes('href')).toBe('/plugin/run-1')
    await chart.trigger('keydown', { key: 'Home' })
    expect(t('check-picked').text()).toContain('Card cleared')
    expect(t('check-picked').find('a').exists()).toBe(false)
    await t('check-unpick').trigger('click')
    expect(t('check-picked').exists()).toBe(false)
  })

  it('the last run has no card any more: no link, and why nothing is listed', async () => {
    checks = [{ ...redCheck, last: redRuns.map((run) => ({ ...run, stored: false })) }]
    await open()
    expect(t('check-card').exists()).toBe(false)
    expect(t('check-card-gone').exists()).toBe(true)
    expect(calls.some((c) => c.url.pathname.startsWith('/api/event/'))).toBe(false)
  })

  it('deleting asks first; a failure stays in the dialog', async () => {
    failing = ['DELETE /api/plugin-series']
    await open()
    await t('check-delete').trigger('click')
    expect(asked('DELETE', '/api/plugin-series')).toHaveLength(0)
    await t('check-delete-yes').trigger('click')
    await flushPromises()
    expect(page.get('dialog').text()).toContain('the database is locked')
    failing = []
    checks = checks.slice(1)
    await t('check-delete-yes').trigger('click')
    await flushPromises()
    expect(page.findAll('[data-test="check-row"]')).toHaveLength(3)
    expect(document.activeElement?.getAttribute('aria-current')).toBe('true')
  })
})

describe('it follows the server', () => {
  it('a new run comes by itself, one of another project does not ask', async () => {
    await open()
    const before = asked('GET', '/api/plugin-series').length
    checks = [{ ...redCheck, last: [testRun(-1), ...redRuns.slice(0, 29)] }]
    publish('event.received')
    await vi.advanceTimersByTimeAsync(1100)
    expect(asked('GET', '/api/plugin-series')).toHaveLength(before)
    publish('plugin.run')
    await vi.advanceTimersByTimeAsync(1100)
    expect(t('check-result').text()).toBe('All 10 tests passed')
  })

  it('a report that could not be read is told, until a run comes after it', async () => {
    const at = new Date(LAST_RUN + 60_000).toISOString()
    plugins = [{ ...reports, last_error: { message: 'x', at, event: 'broken-1', via: 'port' } }]
    await open()
    expect(t('checks-unread').get('a').attributes('href')).toBe('/plugin/broken-1')
    page.unmount()
    plugins = [{ ...reports, last_error: { message: 'x', at: new Date(LAST_RUN - 60_000).toISOString(), event: 'broken-1' } }]
    await open()
    expect(t('checks-unread').exists()).toBe(false)
  })

  it('a plugin with an older text: said, and refreshed by one press', async () => {
    plugins = [reports, { ...reports, name: 'eslint', newer: true }]
    await open()
    expect(t('checks-old-plugin').text()).toContain('its cards make no history')
    await t('checks-old-plugin').get('button').trigger('click')
    await flushPromises()
    expect(asked('POST', '/api/plugins')[0].body).toEqual({ example: 'eslint', overwrite: true })
    expect(t('checks-old-plugin').exists()).toBe(false)
  })
})

it('an older text that keeps a history is left alone', async () => {
  plugins = [{ ...reports, newer: true }]
  stored = 'return { parse = function() return { series = "shop" } end }'
  await open()
  expect(t('checks-old-plugin').exists()).toBe(false)
})

describe('no runs yet', () => {
  beforeEach(() => {
    checks = []
    plugins = []
  })

  it('one press turns the plugin on, then one command, then the first run shows itself', async () => {
    await open()
    await t('reports-turn-on').trigger('click')
    await flushPromises()
    expect(asked('POST', '/api/plugins')[0].body).toEqual({ example: 'reports' })
    expect(t('reports-on').text()).toContain('port 4010 is open')
    expect(t('reports-turn-on').exists()).toBe(false)
    expect(document.activeElement).toBe(t('way-agent').element)
    await t('way-phpunit').trigger('click')
    expect(page.text()).toContain('vendor/bin/phpunit --log-junit socket://')
    checks = [redCheck]
    publish('plugin.run')
    await vi.advanceTimersByTimeAsync(1100)
    expect(t('check-result').exists()).toBe(true)
  })

  it('one that is off is switched on, not saved anew; an error is told', async () => {
    plugins = [{ ...reports, state: 'off' }]
    failing = ['POST /api/plugins/reports/on']
    await open()
    await t('reports-turn-on').trigger('click')
    await flushPromises()
    expect(asked('POST', '/api/plugins')).toHaveLength(0)
    expect(page.get('[role="alert"]').text()).toBe('the database is locked')
  })

  it('an older text keeps no history: refresh it here', async () => {
    plugins = [{ ...reports, newer: true }]
    await open()
    await t('reports-renew').trigger('click')
    await flushPromises()
    expect(t('reports-on').exists()).toBe(true)
  })

  // A person's own text is not marked by the server: we do not offer to replace it.
  it('cards came and no run: the text of the plugin may name no series', async () => {
    plugins = [{ ...reports, taken: 3 }]
    await open()
    expect(t('reports-no-series').get('a').attributes('href')).toBe('/plugins?plugin=reports')
    page.unmount()
    plugins = [{ ...reports, taken: 0 }]
    await open()
    expect(t('reports-no-series').exists()).toBe(false)
  })

  it('ESLint has a plugin of its own', async () => {
    plugins = [reports]
    await open()
    await t('way-eslint').trigger('click')
    await t('eslint-turn-on').trigger('click')
    await flushPromises()
    expect(asked('POST', '/api/plugins')[0].body).toEqual({ example: 'eslint' })
    expect(t('eslint-turn-on').exists()).toBe(false)
  })

  it('plugins off, a server without runs, a server that does not answer', async () => {
    isEnabled = false
    await open()
    expect(t('checks-off').exists()).toBe(true)
    page.unmount()
    checks = undefined as never
    await open()
    expect(t('checks-unsupported').exists()).toBe(true)
    page.unmount()
    failing = ['GET /api/plugin-series']
    checks = [redCheck]
    await open()
    expect(t('checks-error').exists()).toBe(true)
    failing = []
    await t('checks-error').get('button').trigger('click')
    await flushPromises()
    expect(t('check-result').exists()).toBe(true)
  })
})
