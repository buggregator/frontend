import type { PluginFile } from '../types'

export const pluginFileMock: PluginFile = {
  name: 'stripe',
  state: 'ok',
  error: '',
  warnings: [],
  takes: { method: 'POST', headers: { 'stripe-signature': true }, body: { object: 'event' } },
  has_match: false,
  modified_at: '2026-12-29T18:00:00Z',
  taken: 12,
  failed: 0,
  last_taken_at: '2026-12-29T18:20:00Z',
  last_error: null
}

export const failedPluginMock: PluginFile = {
  ...pluginFileMock,
  name: 'grafana',
  takes: { method: 'POST', body: { alerts: true, receiver: true } },
  taken: 41,
  failed: 3,
  last_error: {
    message: "grafana.lua:3: attempt to index a non-table object(nil) with key 'summary'",
    at: '2026-12-29T18:21:00Z',
    event: 'b41f0c3e-52d7-4a0e-9a53-6c1be2f7d904'
  }
}

export const brokenPluginMock: PluginFile = {
  ...pluginFileMock,
  name: 'invoices',
  state: 'error',
  error: 'invoices.lua:4:7: syntax error',
  takes: null,
  taken: 0,
  last_taken_at: null
}
