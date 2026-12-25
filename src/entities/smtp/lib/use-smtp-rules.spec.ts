import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServerEvent } from '@/shared/types'
import type { SmtpRule } from '../types'
import { emptyRule } from './smtp-rule'
import { smtpRulesOn } from './smtp-rules-on'
import { recentReplies, ruleHits, useSmtpRules } from './use-smtp-rules'

const rule = (id: string, readOnly = false, enabled = true): SmtpRule => ({
  ...emptyRule(),
  id,
  name: id,
  enabled,
  position: 0,
  source: readOnly ? 'config' : 'api',
  read_only: readOnly
})

const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }))

describe('useSmtpRules', () => {
  const list = [rule('config-1', true), rule('a'), rule('b', false, false), rule('c')]
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url.endsWith('/order')) {
      const { ids } = JSON.parse(String(init?.body))
      return json({ data: [list[0], ...ids.map((id: string) => rule(id))] })
    }
    if (init?.method === 'PUT') return json({ ...rule('a'), ...JSON.parse(String(init.body)) })
    if (init?.method === 'POST') return json({ ...rule('new'), ...JSON.parse(String(init.body)) }, 201)
    return json({ data: list })
  })

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockClear()
  })

  afterEach(() => vi.unstubAllGlobals())

  it('loads from /api/smtp/rules, yaml rules apart, and counts the enabled ones for the tab', async () => {
    const r = useSmtpRules()
    await r.load()
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/smtp\/rules$/)
    expect(r.state.value).toBe('ready')
    expect(r.configRules.value.map((x) => x.id)).toEqual(['config-1'])
    expect(r.ownRules.value.map((x) => x.id)).toEqual(['a', 'b', 'c'])
    expect(smtpRulesOn.value).toBe(3)
  })

  it('an older server without the route: unsupported, not an error', async () => {
    fetchMock.mockImplementationOnce(() => json({ message: 'not found' }, 404))
    const r = useSmtpRules()
    await r.load()
    expect(r.state.value).toBe('unsupported')
  })

  it('a failed load is an error', async () => {
    fetchMock.mockImplementationOnce(() => Promise.reject(new TypeError('network')))
    const r = useSmtpRules()
    await r.load()
    expect(r.state.value).toBe('error')
  })

  it('moves an editable rule; only editable ids are sent', async () => {
    const r = useSmtpRules()
    await r.load()
    await r.move('c', -1)
    const [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({ ids: ['a', 'c', 'b'] })
    await r.move('a', -1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('toggles through PUT with the rule kept; yaml rules are not toggled', async () => {
    const r = useSmtpRules()
    await r.load()
    await r.toggle(r.rules.value[1])
    const [url, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/api\/smtp\/rules\/a$/)
    expect(JSON.parse(String(init.body))).toMatchObject({ stage: 'rcpt', enabled: false })
    await r.toggle(r.rules.value[0])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('creates a cleaned rule and reloads the list', async () => {
    const r = useSmtpRules()
    await r.load()
    await r.save(null, { ...emptyRule(), name: ' x ', conditions: [{ field: 'to', op: 'exists', value: 'left' }] })
    const [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit]
    expect(init.method).toBe('POST')
    expect(JSON.parse(String(init.body))).toMatchObject({ name: 'x', conditions: [{ field: 'to', op: 'exists' }] })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})

describe('hits and recent replies from the stored mails', () => {
  const r = { stage: 'rcpt', action: 'reply', code: 452 }
  const events = [
    { uuid: '1', type: 'smtp', project: null, timestamp: 0, payload: { rejected: { ...r, rule_id: 'a' } } },
    { uuid: '2', type: 'smtp', project: null, timestamp: 0, payload: { subject: 'ok' } },
    { uuid: '3', type: 'smtp', project: null, timestamp: 0, payload: { rejected: { ...r, rule_id: 'a' }, rejected_recipients: [{ ...r, rule_id: 'a', email: 'x' }, { ...r, rule_id: 'b', email: 'y' }] } },
    { uuid: '4', type: 'http-dump', project: null, timestamp: 0, payload: { rejected: { rule_id: 'a' } } }
  ] as ServerEvent<unknown>[]

  it('a mail counts once per rule', () => {
    const hits = ruleHits(events)
    expect(hits.get('a')).toBe(2)
    expect(hits.get('b')).toBe(1)
  })

  it('only answered mails, newest first', () => {
    expect(recentReplies(events).map((e) => e.uuid)).toEqual(['1', '3'])
  })
})
