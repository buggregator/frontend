import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { copyTextToClipboard } from '@/shared/lib/clipboard'
import { useEventsStore } from '@/shared/stores'
import { collapsedCardIds } from '@/shared/ui/preview-card/collapsed-cards'
import { normalizeSmsEvent } from '../../lib/normalize-sms-event'
import type { SmsPayload } from '../../types'
import PreviewCard from './preview-card.vue'

vi.mock('@/shared/lib/clipboard', () => ({ copyTextToClipboard: vi.fn().mockResolvedValue(undefined), copyBlobToClipboard: vi.fn() }))

const mountCard = async (payload: Partial<SmsPayload>) => {
  const card = mount(PreviewCard, {
    props: {
      event: normalizeSmsEvent({
        uuid: 'id-1',
        type: 'sms',
        project: null,
        timestamp: 1700000000,
        payload: { from: 'AcmeBank', to: '+4175550102', message: '', gateway: 'plivo', ...payload }
      })
    },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })
  await vi.dynamicImportSettled()
  await flushPromises()
  return card
}

const labels = async (payload: Partial<SmsPayload>) => (await mountCard(payload)).findAll('.event-tag').map((l) => l.text())
const words = (text: string) => text.replace(/\s+/g, ' ').trim()

describe('SMS PreviewCard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    collapsedCardIds.value.clear()
  })

  it('says who writes to whom, and its text opens the SMS', async () => {
    const wrapper = await mountCard({ message: 'Your code is 4417, see https://a.example' })
    expect(words(wrapper.get('.sms-bubble__who').text())).toBe('AcmeBank to +4175550102')
    const link = wrapper.findAllComponents(RouterLinkStub).find((l) => l.text().startsWith('Your code'))
    expect(link?.props('to')).toBe('/sms/id-1')
    expect(wrapper.get('.message-text__link').text()).toBe('https://a.example')
  })

  it('copies the code', async () => {
    const wrapper = await mountCard({ message: 'Your code is 4417' })
    expect(wrapper.get('.message-text__code').text()).toBe('4417')
    await wrapper.get('button.code-copy').trigger('click')
    expect(copyTextToClipboard).toHaveBeenCalledWith('4417')
    await flushPromises()
    expect(wrapper.get('[aria-live]').text()).toBe('Copied')
    expect((await mountCard({ message: 'Order NW-20418 is packed' })).find('button.code-copy').exists()).toBe(false)
  })

  it('counts the parts from two on', async () => {
    const bar = async (message: string) => (await mountCard({ message })).findAll('.sms-parts-bar').map((b) => words(b.text()))
    expect(await bar('a'.repeat(160))).toEqual([])
    expect(await bar('a'.repeat(161))).toEqual(['2 parts, 161 characters'])
    expect(await bar('я'.repeat(80))).toEqual(['2 parts, 80 characters, Unicode'])
  })

  it('labels the gateway and what is wrong', async () => {
    expect(await labels({ message: 'Your code is 4417, see https://a.example' })).toEqual(['plivo'])
    expect(await labels({ warnings: ['Body'] })).toEqual(['plivo', 'Missing: Body'])
    expect(await labels({ message: 'Hi {{ name }}' })).toEqual(['plivo', 'Not filled: {{ name }}'])
  })

  it('says when there is no sender, recipient or text', async () => {
    const text = words((await mountCard({ from: '', to: '' })).text())
    expect(text).toContain('No sender to no recipient')
    expect(text).toContain('No text')
  })

  it('folded: the sender and the text in one line, the code marked', async () => {
    collapsedCardIds.value.add('id-1')
    const folded = (await mountCard({ message: 'Your code\nis 4417' })).get('.preview-card__folded')
    expect(words(folded.text())).toBe('AcmeBank Your code is 4417')
    expect(folded.get('.message-text__code').text()).toBe('4417')
  })

  it('a hit of the search is marked, even across the code', async () => {
    useEventsStore().searchQuery = 'is 44'
    expect((await mountCard({ message: 'Your code is 4417' })).get('mark').text()).toBe('is 44')
  })
})
