import { describe, expect, it } from 'vitest'
import { metricName } from '../mocks'
import { countBy, filterItems, groupByService, isOpenAtFirst, toItems } from './catalog'

const none = { q: '', type: '', source: '', service: '' }

describe('metric catalog', () => {
  it('makes one item per service of a metric', () => {
    const items = toItems([metricName({ services: ['payments', 'checkout'] })])
    expect(items.map((i) => i.id)).toEqual([
      'checkout/checkout.requests',
      'payments/checkout.requests'
    ])
  })

  it('tells apart metrics of one name with different units', () => {
    const items = toItems([metricName({ unit: 'ms' }), metricName({ unit: 's' })])
    expect(new Set(items.map((i) => i.id)).size).toBe(2)
  })

  it('keeps a metric without a service', () => {
    expect(toItems([metricName({ services: [] })])[0].service).toBe('')
  })

  it('filters by part of the name and counts with the other filters on', () => {
    const items = toItems([
      metricName({ name: 'Orders', type: 'gauge' }),
      metricName({ name: 'orders.time', type: 'distribution' }),
      metricName({ name: 'other' })
    ])
    const filters = { ...none, q: 'ORDERS', type: 'gauge' }
    expect(filterItems(items, filters).map((i) => i.name)).toEqual(['Orders'])
    expect(countBy(items, filters, 'type')).toEqual({ gauge: 1, distribution: 1 })
  })

  it('opens the first three services of a wall of 72 metrics', () => {
    const names = Array.from({ length: 72 }, (_, i) =>
      metricName({ name: `m${i}`, services: [`service-${i % 6}`] })
    )
    const groups = groupByService(toItems(names))
    expect(groups.map((_, i) => isOpenAtFirst(groups, i, false))).toEqual([
      true, true, true, false, false, false
    ])
    expect(isOpenAtFirst(groups, 5, true)).toBe(true)
  })
})
