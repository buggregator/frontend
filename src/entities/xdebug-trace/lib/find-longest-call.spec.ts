import { describe, expect, it, vi } from 'vitest'
import type { XdebugTraceNode, XdebugTraceSummary, XdebugTraceTreePage } from '../types'
import { findLongestCall, MAX_PAGES } from './find-longest-call'

const call = (offset: number, incl: number, func = 'execute') => ({ offset, incl, func }) as XdebugTraceNode
const page = (nodes: XdebugTraceNode[], next: number | null = null): XdebugTraceTreePage => ({ nodes, next, truncated: false })
const summary = (slowest: XdebugTraceNode[]) => ({ slowest }) as unknown as XdebugTraceSummary

describe('findLongestCall', () => {
  it('starts the search at the call the summary names', async () => {
    const find = vi.fn().mockResolvedValue(page([call(252, 0.9), call(253, 0.1)], 254))
    expect(await findLongestCall('execute', summary([call(1, 1, 'main'), call(252, 0.9), call(90, 0.2)]), find)).toMatchObject({ offset: 252 })
    expect(find.mock.calls).toEqual([['execute', 252]])
  })

  it('reads every page when the summary does not name it, and takes no other function', async () => {
    const find = vi.fn()
      .mockResolvedValueOnce(page([call(2, 0.1)], 200))
      .mockResolvedValueOnce(page([call(200, 0.9, 'my_execute')], 400))
      .mockResolvedValueOnce(page([call(400, 0.5)]))
    expect(await findLongestCall('execute', summary([]), find)).toMatchObject({ offset: 400 })
    expect(find.mock.calls.map(([, from]) => from)).toEqual([undefined, 200, 400])
  })

  it('stops at some page of a function called without end', async () => {
    const find = vi.fn().mockImplementation((_q: string, from = 0) => Promise.resolve(page([call(from, 0.1)], from + 1)))
    expect(await findLongestCall('execute', null, find)).toMatchObject({ offset: 0 })
    expect(find).toHaveBeenCalledTimes(MAX_PAGES)
  })

  it('gives nothing when no call has that name', async () => {
    expect(await findLongestCall('execute', null, vi.fn().mockResolvedValue(page([call(2, 1, 'my_execute')])))).toBeNull()
  })
})
