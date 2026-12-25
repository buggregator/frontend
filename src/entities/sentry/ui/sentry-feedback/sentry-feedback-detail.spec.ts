import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SentryFeedback } from '../../types'
import SentryFeedbackDetail from './sentry-feedback-detail.vue'

const getExceptionDetail = vi.fn()
vi.mock('../../lib/use-sentry-requests', () => ({ useSentryRequests: () => ({ getExceptionDetail }) }))

const item = (over: Partial<SentryFeedback> = {}): SentryFeedback => ({
  id: '1', project: 'shop', event_id: 'e1', feedback_id: 'f1', name: 'Ann', email: '', message: 'The pay button does nothing',
  url: 'https://shop.test/cart', source: 'feedback', received_at: '2026-12-24T10:00:00Z', ...over
})
const open = async (over: Partial<SentryFeedback> = {}) => {
  const w = mount(SentryFeedbackDetail, { props: { item: item(over) }, global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return w
}
const link = (w: Awaited<ReturnType<typeof open>>) => w.get('[data-test="sentry-feedback-error-link"]').text()

describe('one feedback by itself', () => {
  // In braces: what it returned would run after each test.
  beforeEach(() => {
    getExceptionDetail.mockReset()
  })

  it('names the error behind it, and says where it happened', async () => {
    getExceptionDetail.mockResolvedValue({
      release: 'shop@1.4', exceptions: [{ exception_type: 'TypeError', exception_value: 'x is undefined' }],
      payload: { contexts: { browser: { name: 'Chrome', version: '131' }, os: { name: 'macOS' } } }
    })
    const w = await open()
    expect(link(w)).toMatch(/TypeError\s*x is undefined/)
    const where = w.get('[data-test="feedback-where"]').text()
    for (const part of ['https://shop.test/cart', 'shop@1.4', 'Chrome 131, macOS']) expect(where).toContain(part)
  })

  it('a message without an exception is its own name', async () => {
    getExceptionDetail.mockResolvedValue({ exceptions: [], payload: { message: 'Payment is slow' } })
    expect(link(await open())).toContain('Payment is slow')
  })

  it('an error that is gone keeps its link, feedback without one asks nothing', async () => {
    getExceptionDetail.mockRejectedValue(new Error('404'))
    expect(link(await open())).toBe('Open the error behind it')
    getExceptionDetail.mockClear()
    const w = await open({ event_id: '', url: '' })
    expect(getExceptionDetail).not.toHaveBeenCalled()
    expect(w.find('[data-test="feedback-where"]').exists()).toBe(false)
  })
})
