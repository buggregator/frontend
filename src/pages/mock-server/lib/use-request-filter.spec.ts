import { describe, expect, it } from 'vitest'
import type { MockRequestEvent, MockRule } from '@/entities/mock-server'
import { useRequestFilter } from './use-request-filter'

const request = (uuid: string, rule_id: string | null) =>
  ({ uuid, payload: { mock: { rule_id, matched: !!rule_id } } }) as unknown as MockRequestEvent

const setup = () => {
  const f = useRequestFilter({
    rules: () => [{ id: 'r1' }, { id: 'r2' }] as MockRule[],
    requests: () => [request('a', 'r1'), request('b', 'r2'), request('c', null)],
    noMatchCount: () => 1,
    ruleLabel: (id) => `#${id}`,
    hits: (id) => (id === 'r1' ? 1 : undefined)
  })
  const ids = () => f.visible.value.map((e) => e.uuid)
  const pick = (id: string, value: string[]) => f.apply({ filters: { [id]: { value, not: [] } } })
  const valueOf = (id: string) => f.filters.value.find((x) => x.id === id)!.value
  return { ...f, ids, pick, valueOf }
}

describe('useRequestFilter', () => {
  it('shows all, one rule, or what no rule answered', () => {
    const { ids, pick } = setup()
    expect(ids()).toEqual(['a', 'b', 'c'])
    pick('rule', ['r2'])
    expect(ids()).toEqual(['b'])
    pick('rule', [])
    pick('match', ['none'])
    expect(ids()).toEqual(['c'])
  })

  it('a rule and «No match» turn each other off: together they show nothing', () => {
    const { ids, pick, setRule, valueOf } = setup()
    pick('match', ['none'])
    setRule('r1')
    expect(valueOf('match')).toEqual([])
    expect(ids()).toEqual(['a'])
    pick('match', ['none'])
    expect(valueOf('rule')).toEqual([])
    expect(ids()).toEqual(['c'])
  })

  it('counts what it can: requests without a match, hits of a rule', () => {
    const [match, rule] = setup().filters.value
    expect([match.allCount, match.options[0].count]).toEqual([3, 1])
    expect(rule.options.map((o) => o.count)).toEqual([1, undefined])
  })
})
