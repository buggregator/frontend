import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const themeCss = readFileSync('node_modules/highlight.js/styles/github-dark.css', 'utf8')
const ownCss = readFileSync('src/shared/ui/code-snippet/code-theme.css', 'utf8')

const tokensOf = (selectors: string): string[] => selectors.match(/\.hljs-[\w-]+/g) ?? []

// The tokens the dark theme colours without a background of their own
// (added and removed lines bring one, so they read well in both themes).
const darkTokens = [...themeCss.matchAll(/([^{}]+)\{([^}]*)\}/g)]
  .filter(([, , body]) => /(^|[\s;])color:/.test(body) && !body.includes('background-color:'))
  .flatMap(([, selectors]) => tokensOf(selectors))

const ownTokens = ownCss
  .split('\n')
  .filter((line) => line.startsWith('.code-theme') && line.includes('color: var(--hl-'))
  .flatMap(tokensOf)

describe('code theme', () => {
  it('has a colour for every token highlight.js colours', () => {
    expect(darkTokens).toContain('.hljs-keyword')
    expect([...new Set(darkTokens)].filter((token) => !ownTokens.includes(token))).toEqual([])
  })
})
