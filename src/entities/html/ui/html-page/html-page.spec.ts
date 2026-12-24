import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { PAGE_FRAME_SANDBOX } from '@/shared/ui/email-html-frame'
import { normalizeHtmlEvent } from '../../lib'
import { htmlReportMock } from '../../mocks'
import HtmlPage from './html-page.vue'

const mountPage = () => mount(HtmlPage, { props: { event: normalizeHtmlEvent(htmlReportMock) } })

describe('HtmlPage', () => {
  it('puts the title and size in the head', () => {
    const w = mountPage()
    expect(w.find('h2').text()).toBe('Nightly report')
    expect(w.find('[data-test="html-size"]').text()).toMatch(/b$/i)
  })

  it('has Page and Source tabs, Page first', () => {
    const w = mountPage()
    expect(w.findAll('[role="tab"]').map((t) => t.text())).toEqual(['Page', 'Source'])
    expect(w.find('iframe').isVisible()).toBe(true)
  })

  it('runs the page in the sandbox: its scripts, not the app origin', () => {
    const frame = mountPage().find('iframe')
    expect(frame.attributes('sandbox')).toBe(PAGE_FRAME_SANDBOX)
    expect(frame.attributes('srcdoc')).toContain('Open build #42')
  })

  it('shows the markup as code on the Source tab', async () => {
    const w = mountPage()
    await w.findAll('[role="tab"]')[1].trigger('click')
    expect(w.find('iframe').isVisible()).toBe(false)
    expect(w.find('.code-snippet').text()).toContain('<h1')
  })
})
