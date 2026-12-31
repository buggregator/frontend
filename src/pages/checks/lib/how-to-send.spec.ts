import { expect, it } from 'vitest'
import { originOf, waysToSend } from './how-to-send'

const codeOf = (id: string, isContainer: boolean) =>
  waysToSend({ host: 'box', origin: 'http://box:8010', reportsPort: 4011, isContainer }).find((w) => w.id === id)?.code

it('this server’s address stands in every command', () => {
  expect(codeOf('phpunit', false)).toBe('vendor/bin/phpunit --log-junit socket://box:4011')
  expect(codeOf('phpstan', false)).toContain('--error-format=checkstyle | curl --data-binary @- http://box:8010/reports/my-app')
  expect(codeOf('eslint', false)).toBe('npx eslint -f json . | curl --json @- http://box:8010/reports/eslint')
})

it('a page on https, and the usual ports', () => {
  expect(originOf('bug.example.com', '443', true)).toBe('https://bug.example.com')
  expect(originOf('bug.example.com', '8443', true)).toBe('https://bug.example.com:8443')
  expect([originOf('box', '80', false), originOf('box', '443', false)]).toEqual(['http://box', 'http://box:443'])
})

it('in a container the port may not be published: PHPUnit goes over HTTP', () => {
  expect(codeOf('phpunit', true)).toBe('vendor/bin/phpunit --log-junit junit.xml; curl --data-binary @junit.xml http://box:8010/reports/my-app')
})
