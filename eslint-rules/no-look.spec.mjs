// @vitest-environment node
import { globSync, readFileSync } from 'node:fs'
import { RuleTester } from 'eslint'
import { describe, expect, it } from 'vitest'
import vueParser from 'vue-eslint-parser'
import rule from './no-look.mjs'

RuleTester.describe = describe
RuleTester.it = it

const vue = (code) => ({ code, filename: 'a.vue', languageOptions: { parser: vueParser } })
const bad = (test, what) => ({ ...test, errors: [{ messageId: 'look', data: { what } }] })

new RuleTester().run('no-look', rule, {
  valid: [
    { code: "import { useSettingsStore } from '@/shared/stores'" },
    { code: "const look = 'a'; const id = SETTINGS_ITEMS.look" },
    { code: "localStorage.getItem('theme'); items.get('look'); const { test } = el.dataset" },
    { code: 'el.dataset.test = 1; const skin = theme.skin' },
    vue('<template><p class="bg-gray-100" data-test="look">look</p></template>'),
    vue('<template><p /></template><style>.dark p { color: rgb(var(--gray-100)) }</style>')
  ],
  invalid: [
    bad({ code: "import { useLookStore } from '@/shared/stores'" }, 'useLookStore'),
    bad({ code: "import { LOOK_SKINS as skins } from '@/shared/stores'" }, 'LOOK_SKINS'),
    bad({ code: 'const store = stores.useLookStore()' }, 'useLookStore'),
    bad({ code: 'localStorage.getItem(LocalStorageKeys.Look)' }, 'LocalStorageKeys.Look'),
    bad({ code: 'const isBrand = document.documentElement.dataset.skin' }, 'dataset.skin'),
    bad({ code: "html.getAttribute('data-skin')" }, 'data-skin'),
    bad({ code: 'html.querySelector(`[data-look=${x}]`)' }, 'data-look'),
    bad({ code: 'const { skin } = document.documentElement.dataset' }, 'dataset.skin'),
    bad({ code: 'const { skin: s, ...rest } = el.dataset' }, 'dataset.skin'),
    bad({ code: "localStorage.getItem('look')" }, "getItem('look')"),
    bad({ code: 'window.localStorage.setItem(`look`, x)' }, "setItem('look')"),
    bad({ code: "const look = useLocalStorage('look', 'a')" }, "useLocalStorage('look')"),
    bad({ code: "const look = useStorage('look', 'a')" }, "useStorage('look')"),
    bad(vue(`<template><p class="[[data-skin='brand']_&]:p-4" /></template>`), 'data-skin'),
    bad(vue(`<template><p :class="{ '[[data-skin=brand]_&]:p-4': on }" /></template>`), 'data-skin'),
    bad(vue('<template><p :data-skin="x" /></template>'), 'data-skin'),
    bad(vue('<template><p data-look="a" /></template>'), 'data-look'),
    bad(vue('<template><p v-if="useLookStore().look" /></template>'), 'useLookStore'),
    bad(vue("<template><p /></template><style>[data-skin='brand'] p { color: red }</style>"), 'data-skin')
  ]
})

// ESLint does not read stylesheets: outside src/assets none may name a skin.
it('keeps the skin out of shared stylesheets', () => {
  const files = globSync('src/**/*.{css,scss}').filter((file) => !file.startsWith('src/assets/'))
  expect(files.length).toBeGreaterThan(0)
  expect(files.filter((file) => /data-(skin|look)\b/.test(readFileSync(file, 'utf8')))).toEqual([])
})
