import { expect, it } from 'vitest'
import { lintCheck, oneRunCheck, redCheck } from '../mocks/runs'
import { checkGroups, checkName } from './check-groups'

const titles = (checks: Parameters<typeof checkGroups>[0]) => checkGroups(checks, (key) => key.toUpperCase()).map((g) => [g.title, g.checks.length])

it('the name in the address of the report makes the group', () => {
  expect(checkName({ series: 'shop: PHPStan' })).toEqual({ group: 'shop', name: 'PHPStan' })
  expect(checkName({ series: 'shop: shop' })).toEqual({ group: 'shop', name: 'Tests' })
  expect(checkName({ series: 'PHPStan' })).toEqual({ group: '', name: 'PHPStan' })
  expect(titles([redCheck, oneRunCheck, lintCheck])).toEqual([['shop', 2], ['Without a project name', 1]])
})

it('only checks without a name: no title', () => {
  expect(titles([oneRunCheck])).toEqual([['', 1]])
})

it('several projects of Buggregator: they are named too', () => {
  expect(titles([redCheck, { ...redCheck, project: 'crm' }])).toEqual([['DEFAULT / shop', 1], ['CRM / shop', 1]])
})
