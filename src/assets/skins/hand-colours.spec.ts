import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { PALETTES, SKINNED_FAMILIES } from './palette.mjs'

// These keep their colours in every look.
const OWN_COLOURS = [
  'src/entities/sms/ui/sms-phones/', // the screens of phones
  'src/pages/login/', // a dark picture of its own
  'src/shared/lib/project-avatar/', // the colours of a project
  'src/pages/settings/lib/look-options.ts', // small pictures of the looks
  'src/entities/sentry/lib/trace-graph/', // services: told apart, not themed
  'src/entities/sentry/ui/trace-graphs/trace-flame-graph.vue', // dark text on those bars
  'src/entities/sentry/ui/service-map/', // a service without a colour
  'src/assets/skins/'
]

// Shades of today that the brand skin draws in another colour.
const MOVED = new Map(
  SKINNED_FAMILIES.flatMap((family) =>
    Object.entries(PALETTES.today.light[family])
      .filter(([shade, hex]) => [PALETTES.brand.light, PALETTES.brand.dark].some((palette) => palette[family][shade] !== hex))
      .map(([shade, hex]) => [hex.toLowerCase(), `--${family}-${shade}`] as const)
  )
)

// var(--kit-err, #f87171) follows the skin already: the hex is today's own shade.
const withoutFallbacks = (text: string) => text.replace(/var\(--(kit-[\w-]+|l\d|lbad),\s*#\w+\)/g, '')

const withoutComments = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').replace(/(^|\s)\/\/.*$/gm, '$1')

it('writes a shade of the palette as its variable, so that it follows the skin', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .map((name) => `src/${name}`)
    .filter((file) => /\.(vue|css|scss|ts)$/.test(file))
    .filter((file) => !/\.(spec|stories)\.ts$|\/mocks?\/|\.d\.ts$/.test(file) && !OWN_COLOURS.some((path) => file.startsWith(path)))

  const found = files.flatMap((file) =>
    [...withoutFallbacks(withoutComments(readFileSync(file, 'utf8'))).matchAll(/#[0-9a-f]{6}\b/gi)]
      .filter(([hex]) => MOVED.has(hex.toLowerCase()))
      .map(([hex]) => `${file}: ${hex} is ${MOVED.get(hex.toLowerCase())}`)
  )
  expect(found).toEqual([])
})
