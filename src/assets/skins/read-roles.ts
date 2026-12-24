import { readFileSync } from 'node:fs'
import { paletteRules } from './palette.mjs'

// For the specs of tokens: what a variable is in a skin and a theme, and the
// contrast of two of them.
export type Vars = Record<string, string>
export type Skin = 'today' | 'brand'
export type Theme = 'light' | 'dark'

// The selectors of the brand skin, as the palette writes them.
const [, BRAND, BRAND_DARK] = Object.keys(paletteRules)
const LAYERS = {
  today: { light: [':root'], dark: [':root', '.dark'] },
  brand: { light: [':root', BRAND], dark: [':root', '.dark', BRAND, BRAND_DARK] }
}

const varsIn = (body: string): Vars =>
  Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]))

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const indexCss = withoutComments(readFileSync('src/assets/index.css', 'utf8'))

const declared = (selector: string): Vars =>
  Object.assign(
    {},
    ...[...indexCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selectors]) => selectors.trim() === selector)
      .map(([, , body]) => varsIn(body))
  )

export const rolesOf = (skin: Skin, theme: Theme): Vars =>
  Object.assign({}, ...LAYERS[skin][theme].map((selector) => ({ ...(paletteRules as Record<string, Vars>)[selector], ...declared(selector) })))

// The roles together with the tokens of one file: its light block, then the
// dark one (`.dark & {` in SCSS, `.dark .x {` in CSS).
export const tokensOf = (file: string, skin: Skin, theme: Theme): Vars => {
  const [light, dark = ''] = withoutComments(readFileSync(file, 'utf8')).split(/\.dark [&.]/)
  const block = (text: string) => varsIn(text.slice(0, text.indexOf('}') + 1 || undefined))
  return { ...rolesOf(skin, theme), ...block(light), ...(theme === 'dark' ? block(dark) : {}) }
}

export const toRgb = (vars: Vars, value: string): number[] => {
  const variable = value.match(/^var\((--[\w-]+)(?:,\s*(.+))?\)$/)
  if (variable) return toRgb(vars, vars[variable[1]] ?? variable[2])
  const palette = value.match(/^rgb\(var\((--[\w-]+)\)\)$/)
  if (palette) return vars[palette[1]].split(' ').map(Number)
  const hex = value.length === 4 ? value.replace(/\w/g, '$&$&') : value
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// Of two variables, or of colours written as in CSS.
export const contrast = (vars: Vars, a: string, b: string) => {
  const [hi, lo] = [a, b].map((v) => luminance(toRgb(vars, v.startsWith('--') ? `var(${v})` : v))).sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// «text on ground» of the pairs under the least contrast.
export const weakPairs = (vars: Vars, pairs: Record<string, string[]>, least = 4.5) =>
  Object.entries(pairs).flatMap(([text, grounds]) =>
    grounds.filter((ground) => contrast(vars, text, ground) < least).map((ground) => `${text} on ${ground}`)
  )
