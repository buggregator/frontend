import colors from 'tailwindcss/colors'
import { describe, expect, it } from 'vitest'
import { PALETTES, paletteRules, SKINNED_FAMILIES, type Palette } from './palette.mjs'

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
// «gray-500», or a hex colour as it is.
const pick = (palette: Palette, name: string) => {
  if (name.startsWith('#')) return name
  const [family, shade] = name.split('-') as [keyof Palette, string]
  return palette[family][shade]
}

// Text over ground as the components pair them: 4.5 for text.
const TEXT_PAIRS = {
  light: {
    'gray-500': ['#ffffff', 'gray-50'],
    'gray-600': ['#ffffff', 'gray-50', 'gray-100', 'gray-200'],
    'gray-800': ['#ffffff', 'gray-50', 'gray-100', 'gray-200'],
    'blue-600': ['#ffffff', 'gray-50'],
    'blue-700': ['#ffffff', 'gray-50', 'gray-100', 'blue-50', 'blue-100'],
    'rose-700': ['#ffffff', 'gray-50', 'rose-50', 'rose-100'],
    'amber-700': ['#ffffff', 'gray-50', 'amber-50'],
    'amber-800': ['#ffffff', 'amber-100'],
    'green-700': ['#ffffff', 'gray-50', 'green-50']
  },
  dark: {
    'gray-400': ['gray-900', 'gray-800'],
    'gray-300': ['gray-900', 'gray-800', 'gray-700', 'gray-600'],
    'gray-100': ['gray-900', 'gray-800', 'gray-700', 'gray-600'],
    'blue-400': ['gray-900', 'gray-800'],
    'blue-300': ['gray-900', 'gray-800', 'blue-950'],
    'rose-400': ['gray-900', 'gray-800'],
    'rose-300': ['gray-900', 'gray-800'],
    'amber-300': ['gray-900', 'gray-800'],
    'amber-400': ['gray-900', 'gray-800'],
    'green-400': ['gray-900', 'gray-800']
  }
}

describe.each(['today', 'brand'] as const)('skin %s', (skin) => {
  it.each(['light', 'dark'] as const)('has readable text in the %s theme', (theme) => {
    const palette = PALETTES[skin][theme]
    const weak = Object.entries(TEXT_PAIRS[theme]).flatMap(([text, grounds]) =>
      grounds
        .map((ground) => ({ pair: `${text} on ${ground}`, ratio: contrast(pick(palette, text), pick(palette, ground)) }))
        .filter(({ ratio }) => ratio < 4.5)
        .map(({ pair, ratio }) => `${pair}: ${ratio.toFixed(2)}`)
    )
    expect(weak).toEqual([])
  })

  // The edge of a field: 3 is enough for a line.
  it('shows the edge of a field', () => {
    expect(contrast(PALETTES[skin].light.gray['500'], '#ffffff')).toBeGreaterThan(3)
    expect(contrast(PALETTES[skin].dark.gray['500'], PALETTES[skin].dark.gray['800'])).toBeGreaterThan(3)
  })
})

// Pairs under 4.5 already today: the brand skin must not make them worse.
it.each([
  ['light', 'gray-500', ['gray-100', 'gray-200']],
  ['light', 'gray-400', ['#ffffff', 'gray-50']],
  ['light', 'rose-600', ['#ffffff', 'gray-50', 'rose-50', 'rose-100']],
  ['light', 'amber-600', ['#ffffff', 'amber-50']],
  ['light', 'green-600', ['#ffffff', 'green-50']],
  ['dark', 'gray-400', ['gray-700', 'gray-600']],
  ['dark', 'gray-500', ['gray-900', 'gray-800']],
  ['dark', 'blue-400', ['gray-700']],
  ['dark', 'rose-400', ['gray-700']]
] as const)('keeps the weak pairs of the %s theme at least as strong: %s', (theme, text, grounds) => {
  for (const ground of grounds) {
    const [today, brand] = [PALETTES.today[theme], PALETTES.brand[theme]].map((p) => contrast(pick(p, text), pick(p, ground)))
    expect(brand).toBeGreaterThanOrEqual(today)
  }
})

it('shows what is chosen in the brand skin: white on blue', () => {
  expect(contrast('#ffffff', '#1b3160')).toBeGreaterThan(7)
})

it('leaves the palette of today as Tailwind has it', () => {
  for (const family of SKINNED_FAMILIES) {
    for (const [shade, hex] of Object.entries(colors[family])) {
      const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')
      expect(paletteRules[':root'][`--${family}-${shade}`]).toBe(rgb)
    }
  }
})
