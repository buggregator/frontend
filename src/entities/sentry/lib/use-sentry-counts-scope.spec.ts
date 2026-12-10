import { describe, expect, it, vi } from 'vitest'

// getCounts reads the project/period when it is called (withScope()).
let scope = 'project-a'
const pending: Array<() => void> = []
const getCounts = vi.fn(() => {
  const asked = scope
  return new Promise((r) => pending.push(() => r({ exceptions: 0, traces: asked === 'project-b' ? 7 : 0, logs: 0, metrics: 0 })))
})
vi.mock('./use-sentry-requests', () => ({ useSentryRequests: () => ({ getCounts }) }))

const { useSentryCounts } = await import('./use-sentry-counts')

describe('useSentryCounts: scope change while a request runs', () => {
  it('a project switch during a running request still gets the new project counts', async () => {
    const nav = useSentryCounts()
    const first = nav.fetchCounts() // mount: project-a
    scope = 'project-b' // the user switches project; the sub-nav watch fires
    const second = nav.fetchCounts()
    while (pending.length) pending.shift()!()
    await Promise.all([first, second])
    await new Promise((r) => setTimeout(r, 0))
    while (pending.length) pending.shift()!()
    await new Promise((r) => setTimeout(r, 0))

    expect(nav.counts.value.traces).toBe(7)
  })
})
