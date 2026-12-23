import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { CodeSnippet } from '@/shared/ui'
import type { OtlpEndpoints } from './metrics-content'
import SentryEmptyState from './sentry-empty-state.vue'

const grpc = 'http://localhost:4317'
const http = 'http://localhost:4318'

const render = (otlp?: OtlpEndpoints) =>
  mount(SentryEmptyState, { props: { type: 'metrics', otlp } }).text()

describe('SentryEmptyState, metrics', () => {
  it('both OTLP ports on: the Sentry way, then OpenTelemetry over gRPC or HTTP', () => {
    const text = render({ grpc, http, project: '' })
    expect(text).toContain('OpenTelemetry')
    expect(text).toContain('traceMetrics()')
    expect(text).toContain(`OTEL_EXPORTER_OTLP_ENDPOINT=${grpc}\nOTEL_EXPORTER_OTLP_PROTOCOL=grpc`)
    expect(text).toContain(`OTEL_EXPORTER_OTLP_ENDPOINT=${http}\nOTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`)
  })

  it('keeps the lines of the code: long ones scroll', () => {
    const snippets = mount(SentryEmptyState, { props: { type: 'metrics' } }).findAllComponents(CodeSnippet)
    expect(snippets.length).toBeGreaterThan(0)
    expect(snippets.every((snippet) => !snippet.props('wrap'))).toBe(true)
  })

  it('one port off: only the other one is shown', () => {
    expect(render({ grpc, http: '', project: '' })).not.toContain('http/protobuf')
    expect(render({ grpc: '', http, project: '' })).not.toContain('PROTOCOL=grpc')
  })

  it('another project: its key goes in the header, or the metrics land in default', () => {
    expect(render({ grpc, http, project: 'iris-app' }).match(/OTEL_EXPORTER_OTLP_HEADERS=x-buggregator-project=iris-app/g)).toHaveLength(2)
    expect(render({ grpc, http, project: '' })).not.toContain('HEADERS')
  })

  it.each([[undefined], [{ grpc: '', http: '', project: '' }]])('no OTLP port (%o): only the Sentry way', (otlp) => {
    const text = render(otlp)
    expect(text).toContain('traceMetrics()')
    expect(text).not.toMatch(/OpenTelemetry|OTEL_/)
  })
})
