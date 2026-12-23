// Where an OpenTelemetry SDK sends its metrics on this server; '' = that port is off.
export type OtlpEndpoints = {
  grpc: string
  http: string
  // The project to name in the header; '' = the default one, no header needed.
  project: string
}

const SENTRY_SNIPPETS = [
  {
    title: 'PHP SDK',
    language: 'php',
    code: "\\Sentry\\traceMetrics()->count('orders.created', 1);"
  },
  {
    title: 'JavaScript SDK',
    language: 'javascript',
    code: "Sentry.metrics.count('orders.created', 1)"
  }
]

const otelSnippet = (label: string, endpoint: string, protocol: string, project: string) => ({
  title: `OpenTelemetry SDK, ${label}`,
  language: 'dotenv',
  code: [
    `OTEL_EXPORTER_OTLP_ENDPOINT=${endpoint}`,
    `OTEL_EXPORTER_OTLP_PROTOCOL=${protocol}`,
    // Lower case: gRPC metadata keys must be.
    ...(project ? [`OTEL_EXPORTER_OTLP_HEADERS=x-buggregator-project=${project}`] : [])
  ].join('\n')
})

export const metricsContent = (otlp?: OtlpEndpoints) => {
  const snippets = [...SENTRY_SNIPPETS]
  if (otlp?.grpc) snippets.push(otelSnippet('gRPC', otlp.grpc, 'grpc', otlp.project))
  if (otlp?.http) snippets.push(otelSnippet('HTTP', otlp.http, 'http/protobuf', otlp.project))
  const from =
    otlp?.grpc || otlp?.http
      ? 'the Sentry metrics API or OpenTelemetry'
      : 'the Sentry metrics API'

  return {
    title: 'No metrics yet',
    description: `Counters, gauges and distributions sent with ${from} appear here.`,
    snippets,
    docsUrl: ''
  }
}
