import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { holdToast, releaseToast, runToastAction, showToast, toastAction, toastMessage } from './toast'

const action = () => ({ label: 'Undo', run: vi.fn(), onGone: vi.fn() })

describe('toast with an action', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => {
    vi.runAllTimers()
    vi.useRealTimers()
  })

  it('tells when the line goes by itself', () => {
    const undo = action()
    showToast('Cleared', 5000, undo)
    vi.advanceTimersByTime(4999)
    expect(undo.onGone).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(undo.onGone).toHaveBeenCalledOnce()
    expect(toastMessage.value).toBe('')
  })

  it('tells when another notice takes its place, which then has no action', () => {
    const undo = action()
    showToast('Cleared', 5000, undo)
    showToast('Copied')
    expect(undo.onGone).toHaveBeenCalledOnce()
    expect(toastMessage.value).toBe('Copied')
    expect(toastAction.value).toBeNull()
  })

  it('runs once and is not «gone» then', () => {
    const undo = action()
    showToast('Cleared', 5000, undo)
    runToastAction()
    runToastAction()
    vi.runAllTimers()
    expect(undo.run).toHaveBeenCalledOnce()
    expect(undo.onGone).not.toHaveBeenCalled()
  })

  it('stays while it is held', () => {
    const undo = action()
    showToast('Cleared', 5000, undo)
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
})
