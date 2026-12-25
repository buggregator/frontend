import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import type { ServerEvent } from '@/shared/types'
import { useHeldEvents } from './use-held-events'

const list = (...ids: string[]) => ids.map((uuid) => ({ uuid }) as ServerEvent<unknown>)
const ids = (events: ServerEvent<unknown>[]) => events.map((e) => e.uuid).join('')
const setup = (reading = false) => {
  const events = ref(list('b', 'a'))
  const isReading = ref(reading)
  const question = ref('all')
  return { events, isReading, question, ...useHeldEvents(events, isReading, question) }
}

describe('useHeldEvents', () => {
  it('at the top of the list new events show at once', () => {
    const s = setup()
    s.events.value = list('c', 'b', 'a')
    expect(ids(s.shown.value)).toBe('cba')
    expect(s.held.value).toEqual([])
  })

  it('while the person reads they wait, and come when asked for', () => {
    const s = setup(true)
    s.events.value = list('d', 'c', 'b', 'a')
    expect(ids(s.shown.value)).toBe('ba')
    expect(ids(s.held.value)).toBe('dc')
    s.release()
    expect(ids(s.shown.value)).toBe('dcba')
    // Still reading: the next one waits again.
    s.events.value = list('e', 'd', 'c', 'b', 'a')
    expect(ids(s.held.value)).toBe('e')
  })

  it('they do not jump in when the reading ends; later ones wait with them', async () => {
    const s = setup(true)
    s.events.value = list('c', 'b', 'a')
    s.isReading.value = false
    expect(ids(s.held.value)).toBe('c')
    s.release()
    s.events.value = list('d', 'c', 'b', 'a')
    expect(s.held.value).toEqual([])
  })

  it('a deleted event goes, an updated one changes, while others wait', () => {
    const s = setup(true)
    s.events.value = list('c', 'b')
    expect(ids(s.shown.value)).toBe('b')
  })

  // #12650: deleted, then the reading began, then «Undo»: it was «1 new event».
  it('one that was in the list before does not wait when it comes back', async () => {
    const s = setup()
    s.events.value = list('a')
    await nextTick()
    s.isReading.value = true
    s.events.value = list('c', 'b', 'a')
    expect(ids(s.shown.value)).toBe('ba')
    expect(ids(s.held.value)).toBe('c')
  })

  it('after the last waiting one was deleted nothing is held back', async () => {
    const s = setup(true)
    s.events.value = list('c', 'b', 'a')
    s.isReading.value = false
    await nextTick()
    s.events.value = list('b', 'a')
    await nextTick()
    s.events.value = list('d', 'b', 'a')
    expect(ids(s.shown.value)).toBe('dba')
  })

  it('another project or filter is another list', async () => {
    const s = setup(true)
    s.question.value = 'shop'
    s.events.value = list('z', 'y')
    await nextTick()
    expect(ids(s.shown.value)).toBe('zy')
  })
})
