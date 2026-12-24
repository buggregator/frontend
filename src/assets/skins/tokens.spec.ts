import { describe, expect, it } from 'vitest'
import { rolesOf, tokensOf, toRgb, weakPairs } from './read-roles'

// Text drawn with the tokens of a part of the app, over the grounds it has there.
// `known`: weaker than 4.5 in today's look, which stays as it is.
type Part = { file: string; text: Record<string, string[]>; known?: string[] }

const PARTS: Record<string, Part> = {
  charts: {
    file: 'src/shared/ui/time-chart/_chart-tokens.scss',
    text: { '--chart-text': ['--chart-surface'], '--chart-muted': ['--chart-surface'] }
  },
  'trace graphs and the service map': {
    file: 'src/entities/sentry/ui/trace-graphs/trace-graph-theme.css',
    text: {
      '--tg-strong': ['--tg-node', '--tg-pill', '--tg-canvas'],
      '--tg-muted': ['--tg-node', '--tg-canvas'],
      '--tg-err': ['--tg-node', '--tg-pill', '--tg-canvas']
    }
  },
  'crons and queues': {
    file: 'src/entities/sentry/ui/sentry-crons/_cron-tokens.scss',
    text: Object.fromEntries(['ok', 'err', 'miss', 'run', 'wait'].map((state) => [`--cr-${state}`, ['--panel']]))
  },
  'LLM calls': {
    file: 'src/entities/genai/ui/genai.scss',
    text: {
      '--g-strong': ['--g-bg', '--g-sub'],
      '--g-text': ['--g-bg', '--g-hover'],
      '--g-muted': ['--g-bg', '--g-sub', '--g-hover', '--g-new'],
      '--g-faint': ['--g-bg', '--g-hover', '--g-new'],
      '--g-accent': ['--g-bg', '--g-sel'],
      '--g-err': ['--g-bg', '--g-err-bg'],
      '--g-warn': ['--g-warn-bg']
    },
    known: ['light: --g-faint on --g-hover', 'light: --g-faint on --g-new']
  },
  SMS: {
    file: 'src/entities/sms/ui/sms-tokens.scss',
    text: {
      '--sms-text': ['--sms-card', '--sms-soft', '--sms-soft-hover'],
      '--sms-strong': ['--sms-card'],
      '--sms-muted': ['--sms-card', '--sms-soft'],
      '--sms-accent-text': ['--sms-card', '--sms-accent-bg'],
      '--sms-good': ['--sms-card'],
      '--sms-err': ['--sms-err-bg'],
      '--sms-warn': ['--sms-card', '--sms-warn-bg']
    },
    known: ['dark: --sms-muted on --sms-soft']
  },
  'highlighted code': {
    file: 'src/shared/ui/code-snippet/code-theme.css',
    text: Object.fromEntries(
      ['key', 'title', 'value', 'head', 'string', 'name', 'list', 'note', 'tag', 'text'].map((name) => [`--hl-${name}`, ['--code']])
    ),
    known: ['dark: --hl-head on --code']
  },
  'the broadcast console': {
    file: 'src/entities/broadcast/ui/broadcast-theme.css',
    text: Object.fromEntries(['key', 'err', 'warn', 'info', 'live'].map((name) => [`--bc-${name}`, ['--panel']]))
  }
}

// What a card of the app is filled with (bg-white dark:bg-gray-800).
const PANEL = { light: '#ffffff', dark: 'rgb(var(--gray-800))' }

// The ground of highlighted code (bg-gray-50 dark:bg-gray-900).
const CODE = { light: 'rgb(var(--gray-50))', dark: 'rgb(var(--gray-900))' }

const SKINS = ['today', 'brand'] as const
const THEMES = ['light', 'dark'] as const

describe.each(Object.entries(PARTS))('tokens of %s', (_, { file, text, known = [] }) => {
  it.each(SKINS.flatMap((skin) => THEMES.map((theme) => [skin, theme] as const)))('are readable: %s, %s', (skin, theme) => {
    const weak = weakPairs({ ...tokensOf(file, skin, theme), '--panel': PANEL[theme], '--code': CODE[theme] }, text).map((pair) => `${theme}: ${pair}`)
    expect(weak).toEqual(skin === 'today' ? known.filter((pair) => pair.startsWith(theme)) : [])
  })
})

// kit-values.md of the design (#12459): light, dark.
const KIT: Record<string, [string, string]> = {
  '--l1': ['#133680', '#bfd6fe'],
  '--l2': ['#3b82f6', '#3b82f6'],
  // Not the kit's #93c5fd and #174bb8: too weak for a line, see index.css.
  '--l3': ['#6c7c9b', '#6c7c9b'],
  '--lbad': ['#d11f45', '#e4556e'],
  '--ok': ['#14693b', '#5cdb95'],
  '--warn': ['#7a5200', '#facc4b'],
  '--err': ['#b81237', '#ff8095'],
  '--err-bg': ['#ffecef', '#301019'],
  '--accent': ['#f35e35', '#ff875d'],
  '--accent-text': ['#b23713', '#ff875d']
}
const CHART_ROLES = { '--chart-p99': '--l1', '--chart-p95': '--l2', '--chart-1': '--l2', '--chart-p50': '--l3', '--chart-error': '--lbad', '--chart-marker': '--accent' }

it.each(THEMES)('has the values of the kit in the brand skin: %s', (theme) => {
  const at = theme === 'light' ? 0 : 1
  const vars = tokensOf(PARTS.charts.file, 'brand', theme)
  const shown = (names: string[]) => Object.fromEntries(names.map((name) => [name, toRgb(vars, `var(${name})`)]))
  const roles = Object.fromEntries(Object.entries(KIT).map(([name, values]) => [name, toRgb({}, values[at])]))
  expect(shown(Object.keys(KIT))).toEqual(roles)
  expect(shown(Object.keys(CHART_ROLES))).toEqual(
    Object.fromEntries(Object.entries(CHART_ROLES).map(([name, role]) => [name, roles[role]]))
  )
})

// What code-lines.vue is drawn with, the line that broke included.
it.each(SKINS.flatMap((skin) => THEMES.map((theme) => [skin, theme] as const)))('shows lines of code readably: %s, %s', (skin, theme) => {
  const text = { '--code-text': ['--code-bg', '--look'], '--text-3': ['--code-bg'], '--on-look': ['--look'] }
  expect(weakPairs(rolesOf(skin, theme), text)).toEqual([])
})

// text-blue-600 and its like: colours of links and states as text.
it.each(THEMES)('writes links, states and quiet text readably on every ground of the brand skin: %s', (theme) => {
  const vars = rolesOf('brand', theme)
  const names = ['gray', 'blue', 'rose', 'amber', 'green'].map((family) => `rgb(var(--${family}-text))`)
  const grounds = ['--card', '--page', '--field']
  // In the dark theme the classes take a lighter shade: only the quiet text is written with its own.
  const text = Object.fromEntries((theme === 'light' ? names : names.slice(0, 1)).map((name) => [name, grounds]))
  expect(weakPairs(vars, text)).toEqual([])
})

// The lines of a chart are told from its ground.
it.each(THEMES)('draws every line of a chart at 3:1 or more in the brand skin: %s', (theme) => {
  const vars = { ...tokensOf(PARTS.charts.file, 'brand', theme) }
  const lines = Object.fromEntries(['p50', 'p95', 'p99'].map((name) => [`--chart-${name}`, ['--chart-surface']]))
  expect(weakPairs(vars, lines, 3)).toEqual([])
})

// They fall back to today's own shades where they are used: a value here would recolour today's look.
it.each(THEMES)('keeps the names of the brand skin out of the look of today: %s', (theme) => {
  const names = Object.keys(rolesOf('today', theme)).filter((name) => /^--(kit-|l\d$|lbad$)/.test(name))
  expect(names).toEqual([])
})

const DUMP = 'src/assets/symfony-var-dump.css'
const DUMP_NAMES = ['text', 'num', 'const', 'str', 'note', 'dim', 'public', 'protected', 'private', 'meta', 'key']

it("writes a dump readably in the light theme of today's look", () => {
  const text = Object.fromEntries(DUMP_NAMES.map((name) => [`--dump-${name}`, ['--code']]))
  expect(weakPairs({ ...tokensOf(DUMP, 'today', 'light'), '--code': CODE.light }, text)).toEqual([])
})

// Dumps are always drawn with these, on the ground of highlighted code.
it.each(THEMES)('writes a dump readably in the brand skin: %s', (theme) => {
  const names = ['--kit-code-text', '--kit-code-key', '--kit-code-str', '--kit-code-num', '--kit-code-dim', '--kit-warn', '--kit-err']
  const text = Object.fromEntries(names.map((name) => [name, ['--code', '--kit-code-bg']]))
  // Its search bar and its menu.
  const bar = { '--kit-quiet': ['--kit-card', '--kit-field'], '--kit-code-text': ['--kit-card', '--kit-field'] }
  const vars = { ...rolesOf('brand', theme), '--code': CODE[theme] }
  expect([...weakPairs(vars, text), ...weakPairs(vars, bar)]).toEqual([])
})
