import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { EventTypes, RouteName, type EventType } from '@/shared/types'
import { IconSvg } from '@/shared/ui'
import { kindLinkLabel, kindNav, isKindActive, type KindNavInput } from './kind-nav'

const ALL: EventType[] = Object.values(EventTypes)

const input = (over: Partial<KindNavInput> = {}): KindNavInput => ({
  available: ALL,
  isShown: () => true,
  counts: { errors: 3, traces: 16, logs: 1234 },
  feedCount: () => 0,
  mockServer: true,
  xdebug: true,
  ...over
})

const ids = (groups: ReturnType<typeof kindNav>) => groups.map((g) => [g.id, g.items.map((i) => i.id)])

// Menu variant B (#9246, design #9236 B): the menu by data kind; the SDK
// becomes a source filter inside each page.
describe('kindNav', () => {
  it('groups the data kinds, Sentry extras and tools', () => {
    expect(ids(kindNav(input()))).toEqual([
      ['app', ['errors', 'traces', 'logs', 'mqtt', 'checks', 'profiles', 'dumps', 'http', 'function-traces', 'html', 'plugins', 'security', 'inspector']],
      ['messages', ['mail', 'sms', 'broadcast']],
      ['sentry-extras', ['sentry-extras']],
      ['tools', ['mock-server', 'xdebug']]
    ])
  })

  it('every entry has its own drawn icon', () => {
    const icons = kindNav(input({ available: [...ALL, 'genai'] })).flatMap((g) => g.items.map((i) => i.icon))
    icons.forEach((name) => {
      expect(mount(IconSvg, { props: { name } }).find('svg').exists(), name).toBe(true)
    })
    expect(new Set(icons).size).toBe(icons.length)
  })

  it('Checks with the plugins of the server, unless the menu hides them', () => {
    const app = (over: Partial<KindNavInput>) => kindNav(input(over))[0].items.map((i) => i.id)
    expect(app({ available: ALL.filter((id) => id !== 'plugin') })).not.toContain('checks')
    expect(app({ isShown: (id) => id !== 'checks' })).not.toContain('checks')
  })

  it('LLM calls after Logs, only while the server collects them and the menu shows them', () => {
    const app = (over: Partial<KindNavInput>) => kindNav(input(over))[0].items.map((i) => i.id).slice(0, 4)
    expect(app({ available: [...ALL, 'genai'] })).toEqual(['errors', 'traces', 'logs', 'llm-calls'])
    expect(app({ available: ALL })).not.toContain('llm-calls')
    expect(app({ available: [...ALL, 'genai'], isShown: (id) => id !== 'llm-calls' })).not.toContain('llm-calls')
  })

  it('Errors, Traces, Logs count across sources; the rest count their feed events', () => {
    const feed: Record<string, number> = { ray: 2, 'var-dump': 3, smtp: 1500 }
    const items = kindNav(input({ feedCount: (t) => feed[t] ?? 0 })).flatMap((g) => g.items)
    const count = (id: string) => items.find((i) => i.id === id)!.count

    expect(count('errors')).toBe('3')
    expect(count('logs')).toBe('999+')
    expect(count('dumps')).toBe('5')
    expect(count('mail')).toBe('999+')
    expect(count('profiles')).toBe(null)
  })

  it('no server counts yet: Errors, Traces, Logs show no number and are not dimmed', () => {
    const items = kindNav(input({ counts: null })).flatMap((g) => g.items)
    expect(items.slice(0, 3).map((i) => i.count)).toEqual([null, null, null])
    expect(items.slice(0, 3).map((i) => i.empty)).toEqual([false, false, false])
  })

  it('dims a kind nothing of which arrived; tools never', () => {
    const items = kindNav(input({ counts: { errors: 0, traces: 2, logs: 0 } })).flatMap((g) => g.items)
    const empty = (id: string) => items.find((i) => i.id === id)!.empty

    expect([empty('errors'), empty('traces'), empty('logs'), empty('mail')]).toEqual([true, false, true, true])
    expect([empty('sentry-extras'), empty('mock-server')]).toEqual([false, false])
  })

  it('Dumps opens the source that has events, Ray first', () => {
    const dumps = (feed: Record<string, number>, available = ALL) =>
      kindNav(input({ feedCount: (t) => feed[t] ?? 0, available }))[0].items.find((i) => i.id === 'dumps')!

    expect(dumps({}).to).toEqual({ name: RouteName.EventList, params: { type: 'ray' } })
    expect(dumps({ 'var-dump': 1 }).to).toEqual({ name: RouteName.EventList, params: { type: 'var-dump' } })
    expect(dumps({}, [EventTypes.VarDump]).to).toEqual({ name: RouteName.EventList, params: { type: 'var-dump' } })
    expect(dumps({}, [EventTypes.VarDump]).types).toEqual(['var-dump'])
  })

  it('leaves out kinds the server does not take, and empty groups', () => {
    const groups = kindNav(input({ available: [EventTypes.Smtp, EventTypes.Monolog], mockServer: false, xdebug: false }))
    expect(ids(groups)).toEqual([
      ['app', ['logs']],
      ['messages', ['mail']]
    ])
  })

  it('leaves out what Settings › Menu turned off', () => {
    const hidden = new Set(['sentry', 'logs', 'ray', 'mock-server'])
    const groups = kindNav(input({ isShown: (id) => !hidden.has(id) }))
    const all = groups.flatMap((g) => g.items.map((i) => i.id))

    expect(all).not.toContain('errors')
    expect(all).not.toContain('traces')
    expect(all).not.toContain('logs')
    expect(all).not.toContain('sentry-extras')
    expect(all).not.toContain('mock-server')
    // VarDumper still on: Dumps stays, on its one source.
    expect(groups[0].items.find((i) => i.id === 'dumps')!.types).toEqual(['var-dump'])
  })
})

describe('isKindActive', () => {
  const item = (id: string) => kindNav(input()).flatMap((g) => g.items).find((i) => i.id === id)!

  it('lights the kind of the page, its detail pages and its SDK tabs', () => {
    expect(isKindActive(item('errors'), { name: RouteName.SentryExceptionDetail, params: {} })).toBe(true)
    expect(isKindActive(item('traces'), { name: RouteName.SentryTraces, params: {} })).toBe(true)
    expect(isKindActive(item('logs'), { name: RouteName.SentryLogs, params: {} })).toBe(true)
    expect(isKindActive(item('sentry-extras'), { name: RouteName.SentryCronJob, params: {} })).toBe(true)
    expect(isKindActive(item('errors'), { name: RouteName.SentryTraces, params: {} })).toBe(false)
  })

  it('lights a feed kind on the list and on one event of any of its sources', () => {
    expect(isKindActive(item('dumps'), { name: RouteName.EventList, params: { type: 'var-dump' } })).toBe(true)
    expect(isKindActive(item('dumps'), { name: RouteName.EventPage, params: { type: 'ray', id: '1' } })).toBe(true)
    expect(isKindActive(item('mail'), { name: RouteName.SmtpRules, params: { type: 'smtp' } })).toBe(true)
    expect(isKindActive(item('dumps'), { name: RouteName.EventList, params: { type: 'smtp' } })).toBe(false)
    expect(isKindActive(item('profiles'), { name: RouteName.ProfilerCompare, params: {} })).toBe(true)
  })
})

describe('kindLinkLabel', () => {
  const traces = kindNav(input())[0].items[1]

  it('says the «new» number and the count the link shows', () => {
    expect(kindLinkLabel(traces, 2)).toBe('Traces, 2 new, 16')
    expect(kindLinkLabel({ ...traces, count: null }, 0)).toBe('Traces')
  })
})
