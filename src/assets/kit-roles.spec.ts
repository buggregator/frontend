import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { paletteRules } from './skins/palette.mjs'

// The roles of the kit in index.css, with the values they get in a skin and a theme.
const css = readFileSync('src/assets/index.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
type Vars = Record<string, string>

const declared = (selector: string): Vars =>
  Object.fromEntries(
    [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selectors]) => selectors.trim() === selector)
      .flatMap(([, , body]) => [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]))
  )

const BRAND = ":root[data-skin='brand']"
const BRAND_DARK = ":root.dark[data-skin='brand']"
const layers = {
  today: { light: [':root'], dark: [':root', '.dark'] },
  brand: { light: [':root', BRAND], dark: [':root', '.dark', BRAND, BRAND_DARK] }
}

const rolesOf = (skin: 'today' | 'brand', theme: 'light' | 'dark'): Vars => {
  const rules = paletteRules as Record<string, Vars>
  return Object.assign({}, ...layers[skin][theme].map((selector) => ({ ...rules[selector], ...declared(selector) })))
}

const toRgb = (vars: Vars, value: string): number[] => {
  const variable = value.match(/^var\((--[\w-]+)\)$/)
  if (variable) return toRgb(vars, vars[variable[1]])
  const palette = value.match(/^rgb\(var\((--[\w-]+)\)\)$/)
  if (palette) return vars[palette[1]].split(' ').map(Number)
  const hex = value.length === 4 ? value.replace(/\w/g, '$&$&') : value
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (vars: Vars, a: string, b: string) => {
  const [hi, lo] = [a, b].map((name) => luminance(toRgb(vars, vars[name]))).sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// Text over the grounds it is drawn on.
const TEXT: Record<string, string[]> = {
  '--f-text': ['--f-bg', '--f-hover', '--pop', '--pop-hover'],
  '--f-label': ['--f-bg', '--pop', '--pop-hover'],
  '--f-label-hover': ['--f-bg', '--f-hover', '--f-on-bg'],
  '--f-on-text': ['--f-on-bg'],
  '--f-link': ['--pop', '--f-hover'],
  '--f-err': ['--pop'],
  '--seg-text': ['--seg-bg'],
  '--seg-strong': ['--seg-hover'],
  '--btn-text': ['--btn-bg', '--btn-hover'],
  '--btn-text-sm': ['--btn-bg'],
  '--btn-icon-text': ['--pop'],
  '--btn-bad': ['--pop', '--btn-bad-hover']
}
// Weaker in today's look, dark: 4.19, and it stays as it is.
const KNOWN_WEAK = { today: ['--f-link on --f-hover'], brand: [] as string[] }
const EDGES: Record<string, string[]> = { '--f-line': ['--pop'], '--f-focus': ['--pop', '--f-bg'] }

describe.each(['today', 'brand'] as const)('kit of the skin %s', (skin) => {
  it.each(['light', 'dark'] as const)('is readable in the %s theme', (theme) => {
    const vars = rolesOf(skin, theme)
    const weak = [
      [TEXT, 4.5],
      [EDGES, 3]
    ].flatMap(([pairs, least]) =>
      Object.entries(pairs as Record<string, string[]>).flatMap(([text, grounds]) =>
        grounds
          .filter((ground) => contrast(vars, text, ground) < (least as number))
          .map((ground) => `${text} on ${ground}`)
      )
    )
    expect(weak.filter((pair) => !KNOWN_WEAK[skin].includes(pair))).toEqual([])
  })
})

// The values of the kit, on the ground they are drawn on.
it.each(['light', 'dark'] as const)('has readable colours of the states in the %s theme', (theme) => {
  const vars = rolesOf('brand', theme)
  const pairs = [['--ok', '--card'], ['--warn', '--card'], ['--err', '--err-bg'], ['--accent-text', '--card']]
  expect(pairs.filter(([text, ground]) => contrast(vars, text, ground) < 4.5)).toEqual([])
})

// The label is lighter in the brand skin: too weak on a field under the pointer.
it('gives the label its stronger colour wherever a field changes its ground', () => {
  const dir = 'src/shared/ui/fields'
  const files = [...readdirSync(dir).map((name) => `${dir}/${name}`), 'src/shared/ui/fields/filter-bar/filter-bar.vue']
  const missed = files
    .filter((file) => file.endsWith('.vue'))
    .flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/\{([^{}]*)\}/g)]
        .filter(([, body]) => body.includes('background: var(--f-hover)') && !body.includes('--f-label: var(--f-label-hover)'))
        .map(([rule]) => `${file}: ${rule}`)
    )
  expect(missed).toEqual([])
})

it('has the sizes and corners of the kit in the brand skin', () => {
  expect(rolesOf('brand', 'dark')).toMatchObject({
    '--f-h-md': '34px',
    '--f-h-phone': '40px',
    '--f-r': '6px',
    '--seg-h': '24px',
    '--tabs-h': '28px',
    '--tag-h': '18px',
    '--tag-r': '5px'
  })
})
