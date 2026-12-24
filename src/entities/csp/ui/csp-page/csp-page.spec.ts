import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { NormalizedEvent } from '@/shared/types'
import type { CspPayload, CspReport } from '../../types'
import CspPage from './csp-page.vue'

const event = (reports: CspReport[], format = 'csp-report') =>
  ({
    id: '1', type: 'csp', serverName: '', origin: null, labels: [],
    date: new Date(2026, 10, 21, 10, 5, 7),
    payload: { format, reports }
  }) as unknown as NormalizedEvent<CspPayload>

const violation: CspReport = {
  type: 'csp-violation', url: 'https://shop.test/cart', directive: 'script-src-elem',
  blocked: 'https://evil.test/x.js', disposition: 'enforce', policy: "script-src 'self'; report-uri /csp"
}

const mountPage = async (reports: CspReport[], format?: string) => {
  const page = mount(CspPage, { props: { event: event(reports, format) } })
  await flushPromises()
  return page
}

describe('CspPage', () => {
  it('says what happened, how it was sent and when', async () => {
    const w = await mountPage([violation], 'reports+json')
    expect(w.get('h2').text()).toBe('A script from evil.test/x.js was blocked')
    expect(w.text()).toContain('Reporting API')
    expect(w.get('time').text()).toBe('21.11.2026 10:05:07')
  })

  it('has a card for each report', async () => {
    const w = await mountPage([violation, { ...violation, disposition: 'report' }])
    expect(w.get('h2').text()).toBe('2 browser reports')
    expect(w.text()).toContain('report-uri (csp-report)')
    const cards = w.findAll('[data-test="csp-report"]')
    expect(cards).toHaveLength(2)
    expect(cards[1].text()).toContain('report-only')
  })

  it('opens only a web page, without telling it of us', async () => {
    const w = await mountPage([violation, { ...violation, url: 'javascript:alert(1)' }])
    const links = w.findAll('a')
    expect(links).toHaveLength(1)
    expect(links[0].attributes()).toMatchObject({ href: 'https://shop.test/cart', rel: 'noopener noreferrer' })
  })

  it('shows the code and the hash that allows it, for an inline script only', async () => {
    const w = await mountPage([{ ...violation, blocked: 'inline', sample: 'console.log(1)', line: 121 }])
    await expect.poll(() => w.find('[data-test="csp-allow"]').exists()).toBe(true)
    expect(w.get('[data-test="csp-allow"]').text()).toContain("script-src 'self' 'sha256-CihokcEcBW4atb/CW/XWsvWwbTjqwQlE9nj9ii5ww5M='")
    // Chromium cuts the spaces around the code, the hash counts them.
    expect(w.get('[data-test="csp-allow"]').text()).toContain('no space or line break')
    expect(w.text()).toContain('121')
    expect((await mountPage([violation])).find('[data-test="csp-allow"]').exists()).toBe(false)
  })

  it('keeps the policy and the report as sent, folded', async () => {
    const w = await mountPage([{ ...violation, body: { documentURL: 'https://shop.test/cart' } }])
    expect(w.findAll('summary').map((s) => s.text())).toEqual(['The whole policy', 'The report as sent'])
    expect(w.findAll('.code-snippet')[1].text()).toContain('documentURL')
    const old = await mountPage([{ type: 'deprecation', message: 'Old API' }])
    expect(old.findAll('summary').map((s) => s.text())).toEqual(['The report as sent'])
  })
})
