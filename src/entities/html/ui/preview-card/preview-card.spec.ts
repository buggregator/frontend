import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { EMAIL_FRAME_SANDBOX } from '@/shared/ui/email-html-frame'
import { normalizeHtmlEvent } from '../../lib'
import { htmlReportMock, htmlTruncatedMock } from '../../mocks'
import PreviewCard from './preview-card.vue'

const mountCard = async (mock: Parameters<typeof normalizeHtmlEvent>[0]) => {
  const w = mount(PreviewCard, {
    props: { event: normalizeHtmlEvent(mock) },
    global: { stubs: { RouterLink: RouterLinkStub, PreviewCard: { props: ['title', 'subtitle'], template: '<div><h2>{{ title }}</h2><p>{{ subtitle }}</p><slot /></div>' } } }
  })
  await flushPromises()
  return w
}

describe('html PreviewCard', () => {
  it('shows the page itself under its name', async () => {
    const w = await mountCard(htmlReportMock)
    expect(w.find('[data-test="html-card"] iframe').exists()).toBe(true)
    expect(w.get('h2').text()).toBe('Nightly report')
  })

  it('runs no scripts in the feed: a picture of the page that opens the event', async () => {
    const w = await mountCard(htmlReportMock)
    const frame = w.find('iframe')
    expect(frame.attributes('sandbox')).toBe(EMAIL_FRAME_SANDBOX)
    expect(frame.attributes('sandbox')).not.toContain('allow-scripts')
    expect(frame.attributes('srcdoc')).toContain('<h1')
    expect(frame.attributes('tabindex')).toBe('-1')
    expect(w.findComponent(RouterLinkStub).props('to')).toBe(`/html/${htmlReportMock.uuid}`)
    expect(w.find('.html-card__open').text()).toBe('Open the page')
  })

  it('links the text to the event when the feed left the markup out', async () => {
    const w = await mountCard(htmlTruncatedMock)
    expect(w.find('iframe').exists()).toBe(false)
    expect(w.findComponent(RouterLinkStub).props('to')).toBe(`/html/${htmlTruncatedMock.uuid}`)
    expect(w.get('p').text()).toContain('Coverage report')
    expect(w.find('[data-test="html-card-truncated"]').exists()).toBe(true)
  })
})
