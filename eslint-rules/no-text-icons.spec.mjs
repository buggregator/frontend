// @vitest-environment node
import { globSync, readFileSync } from 'node:fs'
import { RuleTester } from 'eslint'
import { describe, expect, it } from 'vitest'
import vueParser from 'vue-eslint-parser'
import rule from './no-text-icons.mjs'
import { findCssIcons, findTextIcon } from './text-icons.mjs'

RuleTester.describe = describe
RuleTester.it = it

const vue = (code) => ({ code, filename: 'a.vue', languageOptions: { parser: vueParser } })
const tpl = (html) => vue(`<template><p>${html}</p></template>`)
const bad = (test, char) => ({ ...test, errors: [{ messageId: 'icon', data: { char } }] })

new RuleTester().run('no-text-icons', rule, {
  valid: [
    tpl('<IconSvg name="plus" /> New rule'),
    tpl('Alt+↑/↓ to reorder'),
    tpl('↑↓ choose · Enter open'),
    tpl('<kbd>Ctrl</kbd>+<kbd>↑</kbd>'),
    tpl('×{{ count }}'),
    tpl('{{ hits }}×'),
    tpl('1440×900, C++ and 2 + 2'),
    tpl('<button title="Move up (Alt+↑)" :aria-label="`a → b`" />'),
    { code: "const s = { caps: ['j', '↓'], hint: 'Ctrl/⌘ K' }" },
    { code: 'const s = `${label} ×${count}`' },
    vue("<template><p /></template><style>p::before { content: '·' }</style>")
  ],
  invalid: [
    bad(tpl('← Requests'), '←'),
    bad(tpl('trace &rarr;'), '→'),
    bad(tpl('&times;'), '×'),
    bad(tpl('× no match'), '×'),
    bad(tpl('+ New rule'), '+'),
    bad(tpl('<b aria-hidden="true">!</b>'), '!'),
    bad(tpl('🗑'), '🗑'),
    bad(tpl("{{ ok ? '✓' : '' }}"), '✓'),
    bad(tpl('<TabItem label="← Back" />'), '←'),
    bad({ code: "const ICON = { failed: '✕' }" }, '✕'),
    bad({ code: 'const s = `${a} → ${b}`' }, '→'),
    bad(vue("<template><p /></template><style>p::before { content: '\\2192' }</style>"), '→')
  ]
})

describe('files ESLint does not read', () => {
  const read = (pattern) =>
    globSync(pattern, { exclude: (f) => /mocks|vendor/.test(f.name ?? f) }).map((f) => [f, readFileSync(f, 'utf8')])

  it('no icon characters in stylesheets', () => {
    const files = read('src/**/*.{css,scss}')
    expect(files.length).toBeGreaterThan(0)
    expect(files.filter(([, css]) => findCssIcons(css).length).map(([f]) => f)).toEqual([])
  })

  it('no icon characters in the texts kept as JSON', () => {
    const files = read('src/**/*.json')
    expect(files.length).toBeGreaterThan(0)
    expect(files.filter(([, text]) => findTextIcon(text)).map(([f]) => f)).toEqual([])
  })
})
