import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEventsStore, useSettingsStore } from '../../stores'
import { EventTypes, type ServerEvent } from '../../types'
import { runOffer, toastOffers } from '../toast'
import { useClear } from './use-clear'

const server = {
  getEventsAll: vi.fn(async () => { throw new Error('offline') }),
  getServerTime: vi.fn(async () => 1e9),
  deleteEventsByType: vi.fn(async () => ({ data: { code: 200 } })),
  deleteEventsList: vi.fn(async () => ({ data: { code: 200 } }))
}
vi.mock('../use-api-transport', () => ({ useApiTransport: () => server }))
const ev = (uuid: string, timestamp: number) =>
  ({ uuid, type: EventTypes.Smtp, project: 'default', timestamp, payload: {} }) as unknown as ServerEvent<unknown>

describe('a deletion, then «Clear» of the kind', () => {
  beforeEach(() => {
    toastOffers.value = []
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
    useSettingsStore().availableEvents = Object.values(EventTypes)
  })
  it.each(['new', 'old'])('one line, one Undo gives back all: %s event', async (id) => {
    const store = useEventsStore()
    store.openKind(EventTypes.Smtp)
    store.setEvents([ev('new', 20)])
    store.setExtra([ev('old', 10), ev('older', 5)])
    useClear().remove([id as never])
    await flushPromises()
    useClear().clear(EventTypes.Smtp, 'SMTP')
    expect(toastOffers.value.map(({ message }) => message)).toHaveLength(1)
    runOffer()
    expect(store.kindEvents.map(({ uuid }) => uuid)).toEqual(['new', 'old', 'older'])
  })
})
