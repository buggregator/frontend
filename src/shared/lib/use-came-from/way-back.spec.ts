import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const loadedAt = (path: string) =>
  Object.assign(performance, { getEntriesByType: () => [{ name: `${window.location.origin}${path}` }] })

beforeEach(() => {
  vi.resetModules()
  window.history.replaceState({ forward: '/sms/a', back: null }, '', '/sms')
})
afterEach(() => {
  Object.assign(performance, { getEntriesByType: undefined })
  window.history.replaceState(null, '', '/')
})

it('a list loaded by the browser (F5) is no way back, the same list later is', async () => {
  loadedAt('/sms')
  const { wayBack } = await import('./way-back')
  expect(wayBack()).toEqual([])
  expect(wayBack()).toEqual(['/sms/a', ''])
})

it('the app was opened on an event: its list is a way back', async () => {
  loadedAt('/sms/a')
  const { wayBack } = await import('./way-back')
  expect(wayBack()).toEqual(['/sms/a', ''])
})
