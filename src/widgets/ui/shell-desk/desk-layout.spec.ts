import { describe, expect, it } from 'vitest'
import { RouteName } from '@/shared/types'
import { MENU_ENTRIES, type MenuEntryId } from '../menu'
import { DESK_WORDS, deskTabs, hasData, idOf, listOf, placeOf } from './desk-layout'

const at = (name: RouteName, params = {}, query = {}) => ({ name, params, query })

describe('where a page of Desk stands', () => {
  it.each([
    [at(RouteName.Home), 'list'],
    [at(RouteName.EventList, { type: 'smtp' }), 'list'],
    [at(RouteName.EventPage, { type: 'smtp', id: 'a' }), 'detail'],
    [at(RouteName.McpEvents, { type: 'mcp' }), 'list'],
    [at(RouteName.McpEvent, { type: 'mcp', id: 'a' }), 'detail'],
    [at(RouteName.SentryTraceDetail, { traceId: 't' }), 'detail'],
    [at(RouteName.Traces, {}, { view: 'map' }), 'full'],
    [at(RouteName.Settings), 'full'],
    [at(RouteName.Broadcast, { type: 'broadcast' }), 'full'],
    [at(RouteName.Login), 'bare'],
    [{ name: undefined, params: {} }, 'full']
  ])('%o: %s', (route, place) => expect(placeOf(route)).toBe(place))

  it('every detail names its list and has an id', () => {
    const details = Object.values(RouteName)
      .map((name) => at(name, { type: 'smtp', id: 'x', traceId: 'x', slug: 'x', chatId: 'x' }))
      .filter((route) => placeOf(route) === 'detail')
    expect(details).toHaveLength(7)
    for (const route of details) {
      expect(placeOf(listOf(route) as never)).toBeOneOf(['list', 'full'])
      expect(idOf(route)).toBe('x')
    }
  })

  it('a cron job is told from its namesake of another project', () => {
    const job = (query: object) => idOf({ name: RouteName.SentryCronJob, params: { slug: 'backup' }, query: { ...query } })
    expect([job({ project: 'shop' }), job({ project: 'blog' }), job({})]).toEqual(['shop/backup', 'blog/backup', 'backup'])
  })
})

describe('the words of the menu', () => {
  it('every entry but Favorites and Settings has one word', () => {
    const inWords = DESK_WORDS.flatMap(({ entries }) => entries)
    const rest = (Object.keys(MENU_ENTRIES) as MenuEntryId[]).filter((id) => !inWords.includes(id))
    expect(rest).toEqual(['favorites', 'settings'])
    expect(new Set(inWords).size).toBe(inWords.length)
  })

  it('a kind without data has none; tools do not wait for data', () => {
    const kinds = new Set(['smtp', 'queues', 'feedback'])
    const there = (id: MenuEntryId) => hasData(id, kinds)
    expect(['smtp', 'crons', 'errors', 'home', 'xdebug'].every((id) => there(id as MenuEntryId))).toBe(true)
    expect(['sms', 'traces', 'llm-calls'].some((id) => there(id as MenuEntryId))).toBe(false)
  })

  it('an older server does not say: all of them', () => {
    expect(hasData('sms', null)).toBe(true)
  })
})

describe('the tabs over a list', () => {
  const all = () => true

  it('the pages that share a word, the open one marked', () => {
    const section = deskTabs(at(RouteName.SmtpRules, { type: 'smtp' }), all)
    expect(section?.tabs.map(({ label }) => label)).toEqual(['Inbox', 'Rules'])
    expect(section?.current).toBe(RouteName.SmtpRules)
  })

  it('the cards of plugins and their files, each one click from the other', () => {
    for (const route of [at(RouteName.EventList, { type: 'plugin' }), at(RouteName.Plugins)]) {
      expect(deskTabs(route, all)?.tabs.map(({ label }) => label)).toEqual(['Cards', 'Plugins'])
    }
    expect(hasData('plugin', new Set(['smtp']))).toBe(true)
  })

  it('the table of all crons is opened from their list', () => {
    const all = at(RouteName.SentryCrons, {}, { view: 'all' })
    expect(placeOf(at(RouteName.SentryCrons))).toBe('list')
    expect([placeOf(all), idOf(all), listOf(all)]).toEqual(['detail', 'all', { name: RouteName.SentryCrons }])
  })

  it('List and Map are tabs of both pages', () => {
    for (const query of [{}, { view: 'map' }]) {
      const section = deskTabs(at(RouteName.Traces, {}, query), all)
      expect(section?.tabs.map(({ label }) => label)).toEqual(['List', 'Map'])
      expect(section?.current).toBe(query.view ?? RouteName.Traces)
    }
  })

  it('leaves out a kind without data, and a single tab', () => {
    const onlyRay = (id: MenuEntryId) => id === 'ray'
    expect(deskTabs(at(RouteName.EventList, { type: 'ray' }), onlyRay)).toBeUndefined()
    expect(deskTabs(at(RouteName.EventList, { type: 'html' }), onlyRay)?.tabs).toHaveLength(2)
  })

  it('the stream has none', () => {
    expect(deskTabs(at(RouteName.Home), all)).toBeUndefined()
  })
})
