// The palette of every skin (#12462): Tailwind's colour classes and
// theme('colors.…') read CSS variables (--gray-800), and a skin gives them
// their values. «today» is Tailwind's own palette, unchanged; «brand» names
// only the shades the brand book has, the rest stay as today.
// Node resolves this file too (tailwind.config.js), it needs the extension.
// eslint-disable-next-line import-x/extensions
import colors from 'tailwindcss/colors.js'

// The families a skin may change; the others keep their plain values.
export const SKINNED_FAMILIES = ['gray', 'blue', 'rose', 'amber', 'green']

const INK = {
  50: '#f4f7ff',
  100: '#e6ecf8',
  200: '#ced8ea',
  300: '#aebbd2',
  400: '#8e9cb8'
}

const BLUE = {
  50: '#edf3ff',
  100: '#dce7ff',
  200: '#bfd6fe',
  700: '#174bb8',
  800: '#133680',
  900: '#10285c',
  950: '#0c1a3a'
}

// The 600 of these three is ours, between the book's shades: Tailwind's own is
// too weak on the book's tints.
const ROSE = { 50: '#ffecef', 300: '#f3aebc', 400: '#ff8095', 600: '#cf1b44', 700: '#b81237', 900: '#74283a', 950: '#301019' }
const AMBER = { 50: '#fff5db', 300: '#eacb7c', 400: '#facc4b', 600: '#b96a00', 700: '#7a5200', 900: '#64501c', 950: '#2a2110' }
const GREEN = { 50: '#e6f6ed', 300: '#a5dbbd', 400: '#5cdb95', 600: '#1a8a4a', 700: '#14693b', 900: '#1f5a3d', 950: '#0e261b' }

const BRAND_LIGHT = {
  // Page 50, field 100, line 200, quiet text 500, second text 600, text 900.
  gray: { ...INK, 500: '#53637f', 600: '#3f506d', 700: '#2a3650', 800: '#1d2638', 900: '#111827', 950: '#0c0e14' },
  blue: BLUE,
  rose: ROSE,
  amber: AMBER,
  green: GREEN
}

const BRAND_DARK = {
  ...BRAND_LIGHT,
  // Page 900, card 800, line 700, strong line 600, quiet text 400, second text 300.
  gray: { ...INK, 300: '#c1cde2', 400: '#94a3bf', 500: '#6c7c9b', 600: '#3a4863', 700: '#2a3650', 800: '#151c2a', 900: '#11151e', 950: '#0c0e14' }
}

// Shades that are too weak as text on the brand's tinted grounds, and the
// colour the kit writes with there: links, states and quiet text
// (kit-values.md, #12459). Only text takes them: a button stays blue-600.
const TEXT_SHADES = { gray: 400, blue: 600, rose: 600, amber: 600, green: 600, emerald: 600 }
const BRAND_LIGHT_TEXT = { gray: '#596a88', blue: BLUE[700], rose: ROSE[700], amber: AMBER[700], green: GREEN[700], emerald: GREEN[700] }

const triplet = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')

const toVars = (families) =>
  Object.fromEntries(
    Object.entries(families).flatMap(([family, shades]) =>
      Object.entries(shades).map(([shade, hex]) => [`--${family}-${shade}`, triplet(hex)])
    )
  )

const toTextVars = (hexOf) => Object.fromEntries(Object.keys(TEXT_SHADES).map((family) => [`--${family}-text`, triplet(hexOf(family))]))

const TODAY = Object.fromEntries(SKINNED_FAMILIES.map((family) => [family, colors[family]]))

const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// Full hex palettes, for the contrast test.
const withToday = (skin) =>
  Object.fromEntries(SKINNED_FAMILIES.map((family) => [family, { ...TODAY[family], ...skin[family] }]))

export const PALETTES = {
  today: { light: TODAY, dark: TODAY },
  brand: { light: withToday(BRAND_LIGHT), dark: withToday(BRAND_DARK) }
}

const todayText = (family) => colors[family][TEXT_SHADES[family]]

// For Tailwind's addBase: the values of each skin on <html>.
export const paletteRules = {
  ':root': { ...toVars(TODAY), ...toTextVars(todayText) },
  ":root[data-skin='brand']": { ...toVars(BRAND_LIGHT), ...toTextVars((family) => BRAND_LIGHT_TEXT[family]) },
  // Only the families that differ from the light ones.
  ":root.dark[data-skin='brand']": {
    ...toVars(Object.fromEntries(Object.entries(BRAND_DARK).filter(([family, shades]) => !isSame(shades, BRAND_LIGHT[family])))),
    ...toTextVars((family) => BRAND_DARK[family]?.[TEXT_SHADES[family]] ?? todayText(family))
  }
}

// For the Tailwind theme: every shade reads its variable.
export const skinnedColors = Object.fromEntries(
  SKINNED_FAMILIES.map((family) => [
    family,
    Object.fromEntries(Object.keys(colors[family]).map((shade) => [shade, `rgb(var(--${family}-${shade}) / <alpha-value>)`]))
  ])
)

// For Tailwind's textColor: the shades above, under the names the classes use.
const textColor = (family) => ({ [TEXT_SHADES[family]]: `rgb(var(--${family}-text) / <alpha-value>)` })
export const skinnedTextColors = {
  ...Object.fromEntries(Object.keys(TEXT_SHADES).map((family) => [family, textColor(family)])),
  red: textColor('rose'),
  orange: textColor('amber')
}
