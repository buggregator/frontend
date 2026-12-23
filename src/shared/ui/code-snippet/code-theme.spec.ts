import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const themeCss = readFileSync('node_modules/highlight.js/styles/github-dark.css', 'utf8')
const snippet = readFileSync('src/shared/ui/code-snippet/code-snippet.vue', 'utf8')

const tokensOf = (selectors: string): string[] => selectors.match(/\.hljs-[\w-]+/g) ?? []

// The tokens the dark theme colours without a background of their own
// (added and removed lines bring one, so they read well in both themes).
const darkTokens = [...themeCss.matchAll(/([^{}]+)\{([^}]*)\}/g)]
  .filter(([, , body]) => /(^|[\s;])color:/.test(body) && !body.includes('background-color:'))
  .flatMap(([, selectors]) => tokensOf(selectors))

const lightTokens = snippet
  .split('\n')
  .filter((line) => line.startsWith(':global(html:not(.dark) .code-theme'))
  .flatMap(tokensOf)

describe('light code theme', () => {
  it('has a colour for every token the dark theme colours', () => {
    expect(darkTokens).toContain('.hljs-keyword')
    expect([...new Set(darkTokens)].filter((token) => !lightTokens.includes(token))).toEqual([])
  })
})
