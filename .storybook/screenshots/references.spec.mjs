// @vitest-environment node
import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { needsReferences, REFERENCE_TITLES, referenceShots } from './references.mjs'

describe('reference stories', () => {
  it.each([
    'src/assets/index.css',
    'src/assets/seg-tokens.scss',
    'src/assets/skins/palette.mjs',
    'tailwind.config.js',
    '.storybook/preview.ts',
    'src/widgets/ui/layout-sidebar/layout-sidebar.vue'
  ])('are shot when %s changes', (file) => {
    expect(needsReferences(['README.md', file])).toBe(true)
  })

  it('are not shot for one component', () => {
    expect(needsReferences(['src/shared/ui/tabs/tab-bar.vue', 'src/assets/skins/palette.spec.ts'])).toBe(false)
    expect(needsReferences([])).toBe(false)
  })

  it('are all there', () => {
    const titles = globSync('src/**/*.stories.ts').map((f) => readFileSync(f, 'utf8').match(/title:\s*["']([^"']+)["']/)?.[1])
    expect(REFERENCE_TITLES.filter((title) => !titles.includes(title))).toEqual([])
  })

  it('come in both skins and both themes', () => {
    const stories = REFERENCE_TITLES.map((title, i) => ({ id: `s${i}`, title }))
    const shots = referenceShots(stories)

    expect(shots).toHaveLength(REFERENCE_TITLES.length * 4)
    expect(new Set(shots.map((s) => s.filename)).size).toBe(shots.length)
    expect(shots.slice(0, 4).map((s) => s.name)).toEqual(['today, dark', 'today, light', 'brand, dark', 'brand, light'])
  })

  it('name the title that is gone', () => {
    expect(() => referenceShots([])).toThrow(REFERENCE_TITLES[0])
  })
})
