import { describe, expect, it, vi } from 'vitest'

const getCounts = vi.fn()
vi.mock('./use-sentry-requests', () => ({ useSentryRequests: () => ({ getCounts }) }))

const { useSentryCounts } = await import('./use-sentry-counts')

// #9237 review: the sub-nav fetches, the page reads the same counts; the
// latest call wins.
describe('useSentryCounts', () => {
  it('callers share the counts', async () => {
    getCounts.mockResolvedValueOnce({ exceptions: 0, traces: 4, logs: 1, metrics: 0 })
    const a = useSentryCounts()
    const b = useSentryCounts()
    expect(a.loaded.value).toBe(false)

    await a.fetchCounts()

    expect(b.counts.value.traces).toBe(4)
    expect(b.loaded.value).toBe(true)
  })

  it('a late answer of an older call does not overwrite the latest', async () => {
    let resolveOld!: (v: unknown) => void
    getCounts.mockReturnValueOnce(new Promise((r) => (resolveOld = r)))
    getCounts.mockResolvedValueOnce({ exceptions: 0, traces: 9, logs: 0, metrics: 0 })
    const c = useSentryCounts()

    const old = c.fetchCounts()
    await c.fetchCounts()
    resolveOld({ exceptions: 0, traces: 1, logs: 0, metrics: 0 })
    await old

    expect(c.counts.value.traces).toBe(9)
  })

  it('a failed request still ends the wait', async () => {
    getCounts.mockRejectedValueOnce(new Error('down'))
    const c = useSentryCounts()
    await expect(c.fetchCounts()).rejects.toThrow('down')
    expect(c.loading.value).toBe(false)
    expect(c.loaded.value).toBe(true)
  })
})
