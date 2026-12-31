import { mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useHttpDump } from '../../lib'
import { httpDumpProxy4xxMock } from '../../mocks'
import PreviewCard from './preview-card.vue'

const card = (over: object = {}) => {
  const event = { ...httpDumpProxy4xxMock, payload: { ...httpDumpProxy4xxMock.payload, ...over } }
  return mount(PreviewCard, {
    props: { event: useHttpDump().normalizeHttpDumpEvent(event as never) },
    global: { stubs: { RouterLink: RouterLinkStub } }
  })
}

describe('HTTP dump card', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('the title is the method and the address, apart from each other', () => {
    const { method } = httpDumpProxy4xxMock.payload.request
    expect(card().get('h2').text()).toMatch(new RegExp(`^${method} \\S+$`))
  })

  it('says the status in its own content too: a narrow card hides the labels', () => {
    const status = card().get('.http-card__status')
    expect(status.text()).toMatch(/^4\d\d$/)
    expect(status.classes()).toContain('http-card__status--warn')
  })

  it('an answer that broke off does not look like a plain 200', () => {
    const status = card({ response: { status_code: 200, headers: {}, body: 'par', cut: { by: 'server', error: 'unexpected EOF' } } }).get('.http-card__status')
    expect(status.text()).toBe('200, cut off')
    expect(status.classes()).toContain('http-card__status--err')
  })

  it('names what a rule did', () => {
    const w = card({ proxy_rule: { rule_id: 'a', rule_name: 'Slow', action: 'timeout', delay_ms: 1 } })
    expect(w.get('[title="Slow"]').text()).toBe('rule no answer')
  })
})
