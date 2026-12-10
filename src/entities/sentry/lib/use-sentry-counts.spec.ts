import { describe, expect, it, vi } from 'vitest'

const getCounts = vi.fn()
vi.mock('./use-sentry-requests', () => ({ useSentryRequests: () => ({ getCounts }) }))

const { useSentryCounts } = await import('./use-sentry-counts')

// #9237 review: the sub-nav and the page read one set of counts, one request.
describe('useSentryCounts', () => {
  it('callers share the counts and a running request', async () => {
    let resolve!: (v: unknown) => void
    getCounts.mockReturnValueOnce(new Promise((r) => (resolve = r)))
    const a = useSentryCounts()
    const b = useSentryCounts()
    expect(a.loaded.value).toBe(false)

    const first = a.fetchCounts()
    const second = b.fetchCounts()
    resolve({ exceptions: 0, traces: 4, logs: 1, metrics: 0 })
    await Promise.all([first, second])

    expect(getCounts).toHaveBeenCalledTimes(1)
    expect(b.counts.value.traces).toBe(4)
    expect(b.loaded.value).toBe(true)
  })

  it('a failed request still ends the wait', async () => {
    getCounts.mockRejectedValueOnce(new Error('down'))
    const c = useSentryCounts()
    await expect(c.fetchCounts()).rejects.toThrow('down')
    expect(c.loading.value).toBe(false)
    expect(c.loaded.value).toBe(true)
  })
})
