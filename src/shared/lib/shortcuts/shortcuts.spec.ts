import { describe, expect, it } from 'vitest'
import { HINT_BARS, allShortcuts, hintsOf, menuTargets, mountedSearchBoxes, shortcutById, shortcutsIn } from './shortcuts'

describe('shortcut registry', () => {
  it('has unique ids', () => {
    const ids = allShortcuts().map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('hint bars name only registered shortcuts', () => {
    const ids = Object.values(HINT_BARS).flatMap((bar) => bar.flatMap((spec) => spec.ids))
    expect(ids.filter((id) => !shortcutById(id))).toEqual([])
  })

  it('shows «/ find» only while a search box is on the page', () => {
    mountedSearchBoxes.value = 0
    expect(hintsOf('event-list').map((h) => h.label)).not.toContain('find')
    mountedSearchBoxes.value = 1
    expect(hintsOf('event-list').map((h) => h.label)).toContain('find')
    mountedSearchBoxes.value = 0
  })

  it('shows the event list hints with their keys', () => {
    expect(hintsOf('event-list').slice(0, 2)).toEqual([
      { caps: ['j', 'k'], label: 'events' },
      { caps: ['Enter'], label: 'open' },
    ])
  })

  it('the digits are the menu of the look, and the list of keys says so', () => {
    const digits = () =>
      shortcutsIn('everywhere').filter((s) => /^[1-9]$/.test(s.keys[0])).map((s) => `${s.keys[0]} ${s.label}`)
    expect(digits()).toHaveLength(9)
    expect(digits()[0]).toBe('1 Errors')
    menuTargets.value = ['Stream', 'Errors', 'Traces'].map((label) => ({ id: label, label, to: '/' }))
    expect(digits()).toEqual(['1 Errors', '2 Traces'])
    expect(shortcutById('go-home')?.label).toBe('Stream')
    expect(hintsOf('event-page')).toContainEqual({ caps: ['1–9'], label: 'pages' })
    menuTargets.value = null
    expect(digits()).toHaveLength(9)
    expect(hintsOf('event-page')).toContainEqual({ caps: ['1–9'], label: 'event types' })
  })
})
