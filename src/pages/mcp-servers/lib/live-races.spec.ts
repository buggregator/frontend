import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { mcpCall, mcpDetail, mcpRun, mcpStatusMock } from '@/entities/mcp/mocks'
import { useMcpCall } from './use-mcp-call'
import { NO_FILTERS, type McpFilters } from './use-mcp-query'
import { useMcpRuns } from './use-mcp-runs'
import { useServiceCalls } from './use-service-calls'

const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } })
let answer: (path: string, url: URL) => unknown
const gates: Record<string, Promise<void> | undefined> = {}
const asked: string[] = []
const hold = (key: string) => { let r = () => {}; gates[key] = new Promise((x) => (r = x)); return () => { gates[key] = undefined; r() } }
// What comes live while an older answer is on its way must not be lost.
beforeEach(() => {
  setActivePinia(createPinia()); asked.length = 0
  for (const k of Object.keys(gates)) delete gates[k]
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input, 'http://localhost')
    const path = url.pathname.replace('/api/mcp/', '')
    asked.push(path + url.search)
    const body = answer(path, url)
    await gates[path + (url.searchParams.get('before') ? ':more' : '')]
    return json(body)
  }))
})
afterEach(() => vi.unstubAllGlobals())
const at = (s: number) => `2026-12-30T18:00:${String(s).padStart(2, '0')}.000Z`
const page = (data: unknown[], next: string | null = null) => ({ data, meta: { next, has_more: !!next } })
const run = <T>(fn: () => T) => effectScope().run(fn)!
const running = mcpCall({ id: 'c1', state: 'running', started_at: at(1), duration_ms: null })
const done = { ...running, state: 'ok' as const, duration_ms: 5 }

it('A: the call ends while its detail is being read', async () => {
  let now = mcpDetail(running)
  answer = () => now
  const open = hold('calls/c1')
  const c = run(() => useMcpCall(ref('c1')))
  await flushPromises()
  now = mcpDetail(done); c.put(done)
  open(); await flushPromises()
  expect(c.detail.value?.call.state).toBe('ok')
})
it('B: a call ends while the other calls of its run are being read', async () => {
  const r = mcpRun({ id: 'r', calls: [running], calls_total: 2, calls_more: 1 })
  answer = (p) => p === 'status' ? mcpStatusMock : p === 'runs' ? page([r]) : page([running, mcpCall({ id: 'c0', started_at: at(0) })])
  const l = run(() => useMcpRuns(ref<McpFilters>(NO_FILTERS), ref(undefined)))
  await flushPromises()
  const open = hold('calls'); const p = l.loadCalls('r'); await flushPromises()
  l.put(done, r); expect(l.runs.value[0].calls[0].state).toBe('ok')
  open(); await p
  expect(l.runs.value[0].calls.find((c) => c.id === 'c1')?.state).toBe('ok')
})
it('C: Show older calls beside a live reading keeps the older page', async () => {
  const mk = (id: string, s: number) => mcpRun({ id, calls: [mcpCall({ id: `c-${id}`, started_at: at(s) })], started_at: at(s), duration_ms: 1 })
  answer = (p, u) => p === 'status' ? mcpStatusMock : u.searchParams.get('before') ? page([mk('old', 1)]) : page([mk('new', 9)], 'cur')
  const l = run(() => useMcpRuns(ref<McpFilters>(NO_FILTERS), ref(undefined)))
  await flushPromises()
  const open = hold('runs'); const p = l.refresh(); await flushPromises()
  await l.loadMore(); expect(l.runs.value.map((r) => r.id)).toEqual(['new', 'old'])
  open(); await p
  expect(l.runs.value.map((r) => r.id)).toEqual(['new', 'old'])
})
it('D: a refresh keeps the calls of a run that were loaded', async () => {
  const c = [2, 1, 0].map((s) => mcpCall({ id: `c${s}`, started_at: at(s) }))
  const r = mcpRun({ id: 'r', calls: c.slice(0, 1), calls_total: 3, calls_more: 2 })
  answer = (p) => p === 'status' ? mcpStatusMock : p === 'runs' ? page([r]) : page(c)
  const l = run(() => useMcpRuns(ref<McpFilters>(NO_FILTERS), ref(undefined)))
  await flushPromises(); await l.loadCalls('r'); expect(l.runs.value[0].calls).toHaveLength(3)
  await l.refresh()
  expect(l.runs.value[0].calls).toHaveLength(3)
})
it('E: mcp.changed during the first load is not forgotten', async () => {
  let rows = [mcpRun({ id: 'before' })]
  answer = (p) => p === 'status' ? mcpStatusMock : page(rows)
  const open = hold('runs')
  const l = run(() => useMcpRuns(ref<McpFilters>(NO_FILTERS), ref(undefined)))
  await flushPromises(); rows = [mcpRun({ id: 'after' })]
  l.refresh(); open(); await flushPromises()
  expect(l.runs.value.map((r) => r.id)).toEqual(['after'])
})
it('F: a filtered list: a call that came during the load is not forgotten', async () => {
  let rows: unknown[] = []
  answer = (p) => p === 'status' ? mcpStatusMock : page(rows)
  const open = hold('runs')
  const l = run(() => useMcpRuns(ref<McpFilters>({ ...NO_FILTERS, state: 'failed' }), ref(undefined)))
  await flushPromises(); rows = [mcpRun({ id: 'after' })]
  l.put(done, mcpRun({ id: 'after' })); open(); await flushPromises()
  expect(l.runs.value.map((r) => r.id)).toEqual(['after'])
})
const FAILED: McpFilters = { ...NO_FILTERS, state: 'failed' }
const bad = (id: string, s: number) => mcpCall({ id, state: 'tool_error', started_at: at(s) })
it.each([['filtered', FAILED], ['all', NO_FILTERS]] as const)('G/H %s: a refresh lands while the other calls of a run are read', async (_name, filters) => {
  const old = mcpRun({ id: 'r', calls: [bad('c1', 1)], calls_total: 2, calls_more: 1 })
  const fresh = mcpRun({ id: 'r', calls: [bad('c2', 2)], calls_total: 3, calls_more: 2 })
  let isNew = false
  answer = (p) => p === 'status' ? mcpStatusMock : p === 'runs' ? page([isNew ? fresh : old])
    : page([...(isNew ? [bad('c2', 2)] : []), bad('c1', 1), bad('c0', 0)])
  const l = run(() => useMcpRuns(ref<McpFilters>(filters), ref(undefined)))
  const ids = () => l.runs.value[0].calls.map((c) => c.id)
  await flushPromises()
  const open = hold('calls'); const p = l.loadCalls('r'); await flushPromises()
  isNew = true
  if (filters === FAILED) l.put(bad('c2', 2), fresh); else l.refresh()
  await flushPromises(); expect(ids()).toContain('c2')
  open(); await p; await flushPromises()
  expect(ids()).toEqual(['c2', 'c1', 'c0'])
})
const greet = (id: string, s: number) => mcpCall({ id, service: true, state: 'ok', started_at: at(s) })
it('O: service calls: Show more during a refresh keeps both answers', async () => {
  let top = [greet('s1', 1)]
  answer = (_p, u) => u.searchParams.get('before') ? page([greet('s0', 0)]) : page(top, 'cur')
  const s = run(() => useServiceCalls(ref(''), ref(undefined)))
  s.isOpen.value = true; await flushPromises()
  top = [greet('s2', 2), greet('s1', 1)]
  const open = hold('calls'); const p = s.refresh(); await flushPromises()
  const more = s.loadMore(); open(); await p; await more
  expect(s.calls.value.map((c) => c.id)).toEqual(['s2', 's1', 's0'])
})
it('P: service calls: another server during Show more: the old cursor is not asked for', async () => {
  answer = (_p, u) => page([greet(u.searchParams.get('server') || 'any', 1)], 'cur')
  const server = ref('')
  const s = run(() => useServiceCalls(server, ref(undefined)))
  s.isOpen.value = true; await flushPromises()
  const open = hold('calls'); const p = s.refresh(); await flushPromises()
  const more = s.loadMore(); server.value = 'files'; await flushPromises()
  open(); await p; await more; await flushPromises()
  expect(s.calls.value.map((c) => c.id)).toEqual(['files'])
})
