import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProfilerRequests } from './use-profiler-requests'

describe('useProfilerRequests', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.unstubAllGlobals())

  // The server's own limit is 100, picked by time: the biggest changes of memory and calls would be missing.
  it('asks for as many compared functions as the server gives', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ json: () => Promise.resolve({ functions: [] }) })
    vi.stubGlobal('fetch', fetchMock)
    await useProfilerRequests().compareProfiles('a', 'b')
    const { searchParams } = new URL(fetchMock.mock.calls[0][0], 'http://localhost')
    expect(Object.fromEntries(searchParams)).toEqual({ base: 'a', compare: 'b', limit: '1000' })
  })
})
