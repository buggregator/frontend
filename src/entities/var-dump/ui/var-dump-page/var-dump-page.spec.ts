import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServerEvent } from '@/shared/types'
import { normalizeVarDumpEvent } from '../../lib/normalize-var-dump-event'
import varDumpStringMock from '../../mocks/var-dump-string.json'
import type { VarDump } from '../../types'
import VarDumpPage from './var-dump-page.vue'

const page = (payload: Partial<VarDump['payload']>, context: Partial<VarDump['context']> = {}) => {
  const event = structuredClone(varDumpStringMock) as unknown as ServerEvent<VarDump>
  Object.assign(event.payload.payload, payload)
  Object.assign(event.payload.context, context)
  return mount(VarDumpPage, { props: { event: normalizeVarDumpEvent(event) } })
}

describe('VarDumpPage', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    setActivePinia(createPinia())
  })

  it('a label is the title, the type stands beside it', () => {
    const w = page({ label: 'before save', type: 'integer', value: 5 })
    expect(w.get('h2').text()).toBe('before save')
    expect(w.get('.event-view__facts').text()).toContain('Integer')
    expect(page({ label: null, type: 'integer', value: 5 }).get('h2').text()).toBe('Integer')
  })

  it('says where it came from: the request, or the command', () => {
    const request = page({}, { request: { method: 'GET', uri: '/orders', controller: 'OrderController', identifier: 'r1' }, cli: undefined })
    expect(request.get('.event-view__facts').text()).toContain('GET /orders')
    expect(request.text()).toContain('OrderController')
    const cli = page({}, { request: undefined, cli: { command_line: 'bin/worker.php', identifier: 'p1' } })
    expect(cli.text()).toContain('bin/worker.php')
  })

  it('«Open all» only when something is folded', () => {
    expect(page({}).find('[data-test="var-dump-open-all"]').exists()).toBe(false)
    const folded = '<pre class=sf-dump id=sf-dump-9>[<samp data-depth=2 class=sf-dump-compact>1</samp>]</pre>'
    expect(page({ type: 'array', value: folded }).find('[data-test="var-dump-open-all"]').exists()).toBe(true)
  })
})
