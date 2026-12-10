import { describe, expect, it } from 'vitest'
import { EventTypes, RouteName } from '@/shared/types'
import type { KindNavGroup, KindNavItem } from '../layout-sidebar/kind-nav'
import { kindCards, toObservability } from './kind-cards'

const item = (over: Partial<KindNavItem>): KindNavItem => ({
  id: 'x',
  label: 'X',
  icon: 'x',
  to: { name: RouteName.Home },
  types: [],
  routes: [],
  count: null,
  empty: false,
  ...over
})

const groups: KindNavGroup[] = [
  {
    id: 'app',
    title: 'Your app',
    items: [
      item({ id: 'errors', label: 'Errors', count: '3', types: [EventTypes.Sentry] }),
      item({ id: 'traces', label: 'Traces', count: null }),
      item({ id: 'dumps', label: 'Dumps', count: '2', types: [EventTypes.RayDump, EventTypes.VarDump] }),
      item({ id: 'html', label: 'HTML pages', empty: true, types: [EventTypes.Html] })
    ]
  },
  { id: 'messages', title: 'Messages', items: [item({ id: 'mail', label: 'Mail', count: '1', types: [EventTypes.Smtp] })] },
  { id: 'tools', title: 'Tools', items: [item({ id: 'mock-server', label: 'Mock server' })] }
]

const feed: Record<string, number> = { ray: 2 }

// Home in menu variant B (#9246, design #9236 B): a card per data kind.
describe('kindCards', () => {
  const cards = kindCards(groups, (t) => feed[t] ?? 0)

  it('a card for each kind of «Your app» and «Messages», no tools', () => {
    expect(cards.map((c) => c.id)).toEqual(['errors', 'traces', 'dumps', 'html', 'mail'])
  })

  it('names where the data comes from: the sources with events, or all the kind takes', () => {
    const sources = (id: string) => cards.find((c) => c.id === id)!.sources
    expect(sources('errors')).toEqual(['Sentry'])
    expect(sources('traces')).toEqual(['Sentry', 'OpenTelemetry'])
    expect(sources('dumps')).toEqual(['Ray'])
    expect(sources('mail')).toEqual(['SMTP'])
  })

  it('the count: «0» when nothing arrived, empty while not known', () => {
    const value = (id: string) => cards.find((c) => c.id === id)!.value
    expect([value('errors'), value('traces'), value('html')]).toEqual(['3', '', '0'])
  })

  it('variant C: the Errors card opens the Errors tab of «Observability»; others stay', () => {
    const cards = kindCards(groups, () => 0).map(toObservability)
    expect(cards.find((c) => c.id === 'errors')?.to).toEqual({ name: RouteName.Home, query: { obs: '1' } })
    expect(cards.find((c) => c.id === 'dumps')?.to).toEqual({ name: RouteName.Home })
  })
})
