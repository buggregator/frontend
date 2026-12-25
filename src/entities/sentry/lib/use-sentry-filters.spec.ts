import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import {
  reloadSentryFilters,
  sentryBarFilters,
  setSentryFilters,
  useSentryFilters,
  type SentryTab
} from './use-sentry-filters'

describe('useSentryFilters', () => {
  beforeEach(() => {
    window.localStorage.clear()
    reloadSentryFilters()
  })

  it('starts on the defaults', () => {
    expect({ ...useSentryFilters() }).toEqual({
      exceptionsView: 'timeline',
      exceptionsLevel: '',
      exceptionsSort: 'recent',
      tracesView: 'list',
      logsLevel: '',
      source: ''
    })
  })

  it('remembers a choice for the next page load', async () => {
    const f = useSentryFilters()
    f.logsLevel = 'error'
    f.tracesView = 'map'
    await nextTick()
    f.logsLevel = ''
    f.tracesView = 'list'
    window.localStorage.setItem('sentry_logs_level', 'error')
    window.localStorage.setItem('sentry_traces_view_mode', 'map')
    reloadSentryFilters()

    expect(f.logsLevel).toBe('error')
    expect(f.tracesView).toBe('map')
  })

  it('keeps reading the view keys saved before the header (grouped / map)', () => {
    window.localStorage.setItem('sentry_exceptions_view_mode', 'grouped')
    window.localStorage.setItem('sentry_traces_view_mode', 'bogus')
    reloadSentryFilters()

    expect(useSentryFilters().exceptionsView).toBe('grouped')
    expect(useSentryFilters().tracesView).toBe('list')
  })

  it('a saved Flow view (removed, #6547) opens the list', () => {
    window.localStorage.setItem('sentry_traces_view_mode', 'flow')
    reloadSentryFilters()
    expect(useSentryFilters().tracesView).toBe('list')
  })

  const on = (tab: SentryTab) =>
    sentryBarFilters(tab).filter((f) => f.value.length).map((f) => f.id)
  const off = { value: [], not: [] }

  it('the bar has the narrowing filters of its tab, not the view', () => {
    const f = useSentryFilters()
    f.exceptionsView = 'grouped'
    expect(on('exceptions')).toEqual([])
    f.exceptionsLevel = 'error'
    f.source = 'otel'
    expect(on('exceptions')).toEqual(['exceptionsLevel'])
    expect(on('logs')).toEqual(['source'])
    expect(on('traces')).toEqual(['source'])
  })

  it('a change of the bar sets its filters and leaves the others', () => {
    const f = useSentryFilters()
    f.exceptionsView = 'grouped'
    f.exceptionsLevel = 'fatal'
    f.logsLevel = 'warn'
    setSentryFilters({ exceptionsLevel: off, host: { value: ['web'], not: [] } })
    expect({ ...f }).toMatchObject({ exceptionsLevel: '', exceptionsView: 'grouped', logsLevel: 'warn' })
    expect(f).not.toHaveProperty('host')
  })

  it('an unknown saved source falls back to all', () => {
    window.localStorage.setItem('sentry_source', 'jaeger')
    reloadSentryFilters()
    expect(useSentryFilters().source).toBe('')
  })
})
