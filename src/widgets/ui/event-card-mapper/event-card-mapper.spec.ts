import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { httpDumpMock } from '@/entities/http-dump/mocks'
import { inspectorMock } from '@/entities/inspector/mocks'
import { monologMock } from '@/entities/monolog/mocks'
import { profilerMock } from '@/entities/profiler/mocks'
import { rayExceptionMock, rayJsonMock, rayTextMock } from '@/entities/ray/mocks'
import { sentryCommonMock } from '@/entities/sentry/mocks'
import { smsTwilioMock } from '@/entities/sms/mocks'
import { smtpWelcomeMock } from '@/entities/smtp/mocks'
import { varDumpStringMock } from '@/entities/var-dump/mocks'
import { xdebugTraceMock } from '@/entities/xdebug-trace/mocks'
import type { ServerEvent } from '@/shared/types'
import EventCardMapper from './event-card-mapper.vue'

vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))

const MARK = 'Zqxmarkerword'

// The payload's string values (not its keys).
const values = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(values) : []

// The payload's keys: a card may show them as labels, which do not change.
const keys = (v: unknown): string[] =>
  v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => [k, ...keys(x)]) : []

// The payload with `word` replaced in its string values.
const replaced = (v: unknown, word: string): unknown =>
  typeof v === 'string'
    ? v.split(word).join(MARK)
    : Array.isArray(v)
      ? v.map((x) => replaced(x, word))
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, replaced(x, word)]))
        : v

// A word of the card's body (not its header) that also stands in the payload.
const shownWord = (wrapper: ReturnType<typeof mount>, payload: unknown): string | undefined => {
  const text = values(payload).join('\n')
  const names = new Set(keys(payload))
  const words: string[] = []
  const walk = document.createTreeWalker(wrapper.element, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.parentElement?.closest('.pc-header')) continue
    words.push(...(n.textContent?.match(/[A-Za-z]{4,}/g) ?? []))
  }
  return words.find((w) => text.includes(w) && !names.has(w))
}

// frontend#416 / #7692: the server updates an event in place (same uuid, new
// payload). Every card must show the new payload, not the one it mounted with.
describe('EventCardMapper: an event updated in place', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  // html, broadcast and a type this UI does not know show no payload text in
  // the feed card, so there is nothing there to go stale.
  it.each([
    ['monolog', monologMock],
    ['sentry', sentryCommonMock],
    ['ray text', rayTextMock],
    ['ray json', rayJsonMock],
    ['ray exception', rayExceptionMock],
    ['var-dump', varDumpStringMock],
    ['http-dump', httpDumpMock],
    ['inspector', inspectorMock],
    ['profiler', profilerMock],
    ['sms', smsTwilioMock],
    ['smtp', smtpWelcomeMock],
    ['xdebug-trace', xdebugTraceMock],
  ])('%s shows the new payload', async (_, mock) => {
    const event = mock as unknown as ServerEvent<unknown>
    const wrapper = mount(EventCardMapper, {
      props: { event },
      global: { stubs: { RouterLink: RouterLinkStub } },
    })
    // A mail and an SMS draw their message in a part that loads by itself.
    await vi.dynamicImportSettled()
    await flushPromises()

    const word = shownWord(wrapper, event.payload)
    expect(word, 'a payload word on the card').toBeDefined()

    await wrapper.setProps({
      event: { ...event, timestamp: event.timestamp + 10, payload: replaced(event.payload, word!) },
    })
    await flushPromises()

    expect(wrapper.text()).toContain(MARK)
  })
})
