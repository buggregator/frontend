// Where an OpenTelemetry SDK sends its metrics on this server; '' = that port is off.
export type OtlpEndpoints = {
  grpc: string
  http: string
  // The project to name in the header; '' = the default one, no header needed.
  project: string
}

const SENTRY_SNIPPET = `# PHP SDK\n\\Sentry\\traceMetrics()->count('orders.created', 1);\n\n# JavaScript SDK\nSentry.metrics.count('orders.created', 1)`

const otelSnippet = (label: string, endpoint: string, protocol: string, project: string) =>
  [
    `# OpenTelemetry SDK, ${label}`,
    `OTEL_EXPORTER_OTLP_ENDPOINT=${endpoint}`,
    `OTEL_EXPORTER_OTLP_PROTOCOL=${protocol}`,
    // Lower case: gRPC metadata keys must be.
    ...(project ? [`OTEL_EXPORTER_OTLP_HEADERS=x-buggregator-project=${project}`] : [])
  ].join('\n')

export const metricsContent = (otlp?: OtlpEndpoints) => {
  const snippets = [SENTRY_SNIPPET]
  if (otlp?.grpc) snippets.push(otelSnippet('gRPC', otlp.grpc, 'grpc', otlp.project))
  if (otlp?.http) snippets.push(otelSnippet('HTTP', otlp.http, 'http/protobuf', otlp.project))
  const from = snippets.length > 1 ? 'the Sentry metrics API or OpenTelemetry' : 'the Sentry metrics API'

  return {
    title: 'No metrics yet',
    description: `Counters, gauges and distributions sent with ${from} appear here.`,
    snippet: snippets.join('\n\n'),
    docsUrl: ''
  }
}
