import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { sentryTabToKindPage } from './kind-redirects'

const toast = vi.fn()
vi.mock('@/shared/lib/use-keyboard-nav', () => ({ showToast: (m: string) => toast(m) }))

// Menu variant B (#9246, design #9236 B states): Sentry's Traces and Logs tabs
// moved to the Traces and Logs pages, with Source: Sentry.
describe('sentryTabToKindPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    toast.mockClear()
  })

  it('variant B: an old /sentry/traces link opens Traces with Source: Sentry, and says so once', () => {
    useSettingsStore().navVariant = 'b'
    const to = { query: { q: '/orders' } }

    expect(sentryTabToKindPage(RouteName.Traces)(to)).toEqual({
      name: RouteName.Traces,
      query: { q: '/orders', source: 'sentry' }
    })
    expect(sentryTabToKindPage(RouteName.Logs)(to)).toEqual({
      name: RouteName.Logs,
      query: { q: '/orders', source: 'sentry' }
    })
    expect(toast).toHaveBeenCalledWith('Sentry › Traces moved here: this list with Source: Sentry')

    sentryTabToKindPage(RouteName.Traces)(to)
    expect(toast).toHaveBeenCalledTimes(2)
  })

  it('variants A and C: the Sentry tab stays', () => {
    useSettingsStore().navVariant = 'a'
    expect(sentryTabToKindPage(RouteName.Traces)({ query: {} })).toBe(true)
    expect(toast).not.toHaveBeenCalled()
  })
})
