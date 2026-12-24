import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, rolesOf, weakPairs } from './skins/read-roles'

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
    const weak = [...weakPairs(vars, TEXT), ...weakPairs(vars, EDGES, 3)]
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
