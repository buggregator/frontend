import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  holdToast,
  releaseToast,
  runOffer,
  showOffer,
  showToast,
  showWhile,
  toastMessage,
  toastOffers,
  waitLines
} from './toast'

let id = 0
const offer = (message = 'Cleared') => ({ id: ++id, message, label: 'Undo', run: vi.fn(), onGone: vi.fn() })

describe('toast with an offer', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => {
    releaseToast('pointer')
    releaseToast('focus')
    vi.runAllTimers()
    vi.useRealTimers()
  })

  it('tells when the line goes by itself', () => {
    const undo = offer()
    showOffer(undo, 5000)
    vi.advanceTimersByTime(4999)
    expect(undo.onGone).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(undo.onGone).toHaveBeenCalledOnce()
    expect(toastOffers.value).toEqual([])
  })

  it('a plain notice stands beside it and goes by its own time', () => {
    const undo = offer()
    showOffer(undo, 5000)
    showToast('Copied')
    expect(toastMessage.value).toBe('Copied')
    vi.advanceTimersByTime(2000)
    expect(toastMessage.value).toBe('')
    expect(undo.onGone).not.toHaveBeenCalled()
    expect(toastOffers.value).toEqual([undo])
  })

  it('runs once and is not «gone» then', () => {
    const undo = offer()
    showOffer(undo, 5000)
    runOffer(undo)
    runOffer(undo)
    vi.runAllTimers()
    expect(undo.run).toHaveBeenCalledOnce()
    expect(undo.onGone).not.toHaveBeenCalled()
  })

  it('the newest is the one a key runs; one said anew is the newest', () => {
    const [first, second] = [offer('a'), offer('b')]
    showOffer(first, 5000)
    showOffer(second, 5000)
    showOffer(first, 5000)
    expect(toastOffers.value).toEqual([second, first])
    runOffer()
    expect(first.run).toHaveBeenCalledOnce()
    expect(second.run).not.toHaveBeenCalled()
  })

  it('one that goes gives no time to the others', () => {
    const [first, second] = [offer('a'), offer('b')]
    showOffer(first, 5000)
    vi.advanceTimersByTime(3000)
    showOffer(second, 5000)
    vi.advanceTimersByTime(5000)
    expect(second.onGone).toHaveBeenCalledOnce()
  })

  it('stays while it is held', () => {
    const undo = offer()
    showOffer(undo, 5000)
    holdToast('focus')
    vi.advanceTimersByTime(20000)
    expect(undo.onGone).not.toHaveBeenCalled()
    holdToast('pointer')
    releaseToast('pointer')
    vi.advanceTimersByTime(20000)
    expect(undo.onGone).not.toHaveBeenCalled()
    releaseToast('focus')
    vi.advanceTimersByTime(5000)
    expect(undo.onGone).toHaveBeenCalledOnce()
  })

  it('the click on one lets the time of the others run again', () => {
    const [first, second] = [offer('a'), offer('b')]
    showOffer(first, 5000)
    showOffer(second, 5000)
    holdToast('pointer')
    runOffer(second)
    vi.advanceTimersByTime(5000)
    expect(first.onGone).toHaveBeenCalledOnce()
  })
})

describe('showWhile', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  const work = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms, 'done'))

  it('says nothing of what is over in a moment', async () => {
    const result = showWhile('Clearing', work(900))
    await vi.advanceTimersByTimeAsync(5000)
    expect(waitLines.value).toEqual([])
    expect(await result).toBe('done')
  })

  it('stands until the last work of that line is over, also when it failed', async () => {
    const failed = expect(showWhile('Clearing', work(3000).then(() => Promise.reject(new Error('no'))))).rejects.toThrow('no')
    showWhile('Clearing', work(5000))
    await vi.advanceTimersByTimeAsync(1000)
    expect(waitLines.value).toEqual(['Clearing'])
    await vi.advanceTimersByTimeAsync(2000)
    await failed
    expect(waitLines.value).toEqual(['Clearing'])
    await vi.advanceTimersByTimeAsync(2000)
    expect(waitLines.value).toEqual([])
  })
})
