import { describe, expect, it } from 'vitest'
import { bodyCode, languageOfFile, languageOfType } from './language-of'

describe('language-of', () => {
  it.each([
    ['/app/src/Cart.php', 'php'],
    ['C:\\app\\Main.CS', 'cs'],
    ['app:///page.server.js?v=1', 'js'],
    ['src/App.vue', 'html'],
    ['Makefile', 'plaintext'],
    // Names every object inherits are not languages.
    ['/app/x.constructor', 'constructor'],
    ['<anonymous>', 'plaintext'],
    ['', 'plaintext']
  ])('%s → %s', (path, language) => {
    expect(languageOfFile(path)).toBe(language)
  })

  it.each([
    ['application/problem+json; charset=utf-8', 'json'],
    ['application/xhtml+xml', 'html'],
    ['image/svg+xml', 'xml'],
    ['text/css', 'css'],
    ['text/javascript', 'javascript'],
    ['application/yaml', 'yaml'],
    ['text/plain', 'plaintext'],
    [null, 'plaintext']
  ])('%s → %s', (type, language) => {
    expect(languageOfType(type)).toBe(language)
  })

  it('lays out JSON, takes the type otherwise, and knows markup without a type', () => {
    expect(bodyCode('{"a":1}', 'text/plain')).toEqual({ code: '{\n  "a": 1\n}', language: 'json' })
    expect(bodyCode('a{}', 'text/css').language).toBe('css')
    expect(bodyCode(' <p>x</p>').language).toBe('html')
    expect(bodyCode('<p>x</p>', 'text/plain').language).toBe('plaintext')
  })
})
