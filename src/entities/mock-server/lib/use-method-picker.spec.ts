import { describe, expect, it } from 'vitest'
import { reactive, ref } from 'vue'
import { operationMock, ruleMock, stripeMock, stripeOperationsMock } from '../mocks'
import type { MockRule } from '../types'
import { useMethodPicker } from './use-method-picker'

const make = (rules: MockRule[] = [], operations = stripeOperationsMock) => {
  const list = ref(rules)
  const picker = reactive(useMethodPicker(() => list.value))
  picker.start({ operations, group: 'openapi:Stripe', project: '', usual: stripeMock.operations })
  return { picker, list }
}
const names = (picker: ReturnType<typeof make>['picker']) => picker.visibleGroups.map((g) => g.name)

describe('useMethodPicker', () => {
  it('starts with the usual methods, their groups first, only the first one open', () => {
    const { picker } = make()
    expect([...picker.ticked].sort()).toEqual([...stripeMock.operations].sort())
    expect(names(picker)).toEqual(['Customers', 'Payment intents', 'Account', 'Refunds'])
    expect(picker.visibleGroups.map((g) => g.isOpen)).toEqual([true, false, false, false])
    expect(picker.visibleGroups[0].ticked).toBe(2)
    expect(picker.isUsual).toBe(true)
  })

  it('a group that exists starts with what it has, whatever its parameters are called', () => {
    const { picker } = make([ruleMock('GET /v1/customers/{id}'), ruleMock('POST /v1/refunds')])
    expect([...picker.ticked].sort()).toEqual(['GET /v1/customers/{customer}', 'POST /v1/refunds'])
    expect(picker.canSave).toBe(false)
  })

  it('the change is what to add and what to take off; the rest is not touched', () => {
    const { picker } = make([ruleMock('POST /v1/customers', { id: 'a' }), ruleMock('POST /v1/refunds', { id: 'b' })])
    picker.tick(['POST /v1/refunds'], false)
    picker.tick(['GET /v1/account'], true)
    expect(picker.added).toEqual(['GET /v1/account'])
    expect(picker.removedRules).toEqual(['b'])
    expect(picker.canSave).toBe(true)
  })

  it('a rule moved to another path by hand is neither shown nor taken off', () => {
    const { picker } = make([ruleMock('POST /v1/customers', { id: 'a' }), ruleMock('POST /mine', { id: 'edited' })])
    picker.clear()
    expect(picker.removedRules).toEqual(['a'])
    expect(picker.others).toBe(1)
  })

  it('counts the room with the other rules of the same project only', () => {
    const own = Array.from({ length: 498 }, (_, i) => ruleMock(`GET /own/${i}`, { group: '' }))
    const { picker } = make([
      ...own,
      ruleMock('GET /yaml', { read_only: true, group: '' }),
      ruleMock('GET /shop', { project: 'shop', group: '' })
    ])
    expect(picker.fits).toBe(2)
    expect(picker.excess).toBe(1)
    expect(picker.canSave).toBe(false)
    picker.tick(['POST /v1/customers'], false)
    expect(picker.canSave).toBe(true)
  })

  it('finds by path and by words, and opens what it found', () => {
    const { picker } = make()
    picker.search('refund')
    expect(names(picker)).toEqual(['Refunds'])
    expect(picker.visibleGroups[0].isOpen).toBe(true)
    picker.search('list all')
    expect(names(picker)).toEqual(['Customers'])
    picker.search('nothing like it')
    expect(picker.visibleGroups).toEqual([])
  })

  it('a method unticked in «Ticked» stays in place until the view is chosen again', () => {
    const { picker } = make()
    picker.show('ticked')
    expect(names(picker)).toEqual(['Customers', 'Payment intents'])
    picker.tick(['POST /v1/payment_intents'], false)
    expect(names(picker)).toEqual(['Customers', 'Payment intents'])
    picker.show('ticked')
    expect(names(picker)).toEqual(['Customers'])
  })

  it('a wide search opens a part of the groups: GitHub has 1,300 methods', () => {
    const many = Array.from({ length: 900 }, (_, i) => operationMock(`GET /g${Math.floor(i / 100)}/x${i}`))
    const { picker } = make([], many)
    picker.search('/')
    const rows = picker.visibleGroups.filter((g) => g.isOpen).reduce((n, g) => n + g.visible.length, 0)
    expect(rows).toBe(200)
    picker.toggleGroup(picker.visibleGroups[5])
    expect(picker.visibleGroups[5].isOpen).toBe(true)
  })

  it('groups by the tag of the spec when it has one', () => {
    const { picker } = make([], [operationMock('GET /repos/{owner}', '', { tags: ['repos'] }), operationMock('GET /{id}')])
    expect(names(picker).sort()).toEqual(['Other', 'repos'])
  })
})
