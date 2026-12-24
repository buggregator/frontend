import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ServerEvent } from '@/shared/types'
import { normalizeCspEvent } from '../../lib/normalize-csp-event'
import type { CspPayload, CspReport } from '../../types'
import PreviewCard from './preview-card.vue'

const inline: CspReport = { type: 'csp-violation', url: 'https://shop.test/', directive: 'script-src-elem', blocked: 'inline', line: 121 }
const card = (reports: CspReport[]) =>
  mount(PreviewCard, {
    props: { event: normalizeCspEvent({ uuid: '1', type: 'csp', timestamp: 1, project: null, payload: { format: 'csp-report', reports } } as unknown as ServerEvent<CspPayload>) },
    global: { stubs: { PreviewCard: { props: ['title', 'subtitle'], template: '<div>{{ title }}|{{ subtitle }}|<slot /></div>' } } }
  })

describe('CSP list card', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('says what was blocked and where', () => {
    expect(card([inline]).text()).toBe('An inline script was blocked|on shop.test, line 121|')
  })

  it('names three reports of one letter, and counts the rest', () => {
    const w = card([inline, { type: 'deprecation', message: 'Old API.' }, inline, inline, inline])
    expect(w.findAll('li').map((li) => li.text())).toEqual(['Old API', 'An inline script was blocked', 'and 2 more'])
  })

  it('survives a letter without reports', () => {
    expect(card([]).text()).toBe('No reports||')
  })
})
