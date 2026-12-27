// Grouped exception (one row per fingerprint)
export interface SentryErrorGroup {
  fingerprint: string
  exception_type: string
  exception_value: string
  // A message event (captureMessage) has no exception: its text (server#546).
  message?: string
  count: number
  first_seen: string
  last_seen: string
  level: string
  handled: boolean | null
  sample_event_id: string
}

// Chronological exception list item
export interface SentryExceptionItem {
  id: string
  event_id: string
  fingerprint: string
  occurrence_count: number
  exception_type: string
  exception_value: string
  message?: string
  level: string
  handled: boolean | null
  transaction: string
  received_at: string
  trace_id: string | null
}

// Summary for embedding in error event detail
export interface SentryTraceSummary {
  trace_id: string
  transaction_name: string
  op: string
  // Of the root request. `total_ms`: of the whole trace, counted here.
  duration_ms: number
  total_ms?: number
  span_count: number
  preview_spans: SentrySpanPreview[]
}

export interface SentrySpanPreview {
  span_id: string
  op: string
  description: string
  start_offset_ms: number
  duration_ms: number
  peer_type: 'db' | 'http' | 'cache' | 'queue' | null
  is_error: boolean
}

// Where the data came from: a Sentry SDK or OpenTelemetry over OTLP (#6522/#6523).
export type TelemetrySource = 'sentry' | 'otel'

export interface SentryTrace {
  trace_id: string
  // The transaction with no parent span is stored. Absent before 2.24.0; false for
  // good when whoever sends the root does not report here.
  has_root?: boolean
  transaction_id: string
  transaction_name: string
  op: string
  // «error» when error_count > 0, else the root transaction's (server#540).
  status: string
  root_status?: string
  duration_ms: number
  span_count: number
  // failed_spans + exceptions + error_logs
  error_count: number
  failed_spans?: number
  exceptions?: number
  error_logs?: number
  received_at: string
  preview_spans: SentrySpanPreview[]
  // A trace may mix both (Sentry SDK in one service, OTel in the next).
  sources?: TelemetrySource[]
  // Distinct service.name, in the order the services started.
  services?: string[]
}

export interface SentrySpan {
  span_id: string
  parent_span_id: string | null
  op: string
  description: string
  status: string
  start_offset_ms: number
  duration_ms: number
  peer_type: string | null
  peer_address: string | null
  is_error: boolean
  source?: TelemetrySource
  service_name?: string | null
  // Sentry span data, or OTel attributes with the otel.* extras (see lib/otel.ts).
  attributes?: Record<string, unknown> | null
  // The entry span of another service's transaction (#6522).
  is_transaction?: boolean
  transaction_id?: string
}

export interface SentryTraceCounts {
  // every span of the trace, the root included
  span_count: number
  // failed_spans + exceptions + error_logs
  error_count: number
  failed_spans: number
  exceptions: number
  error_logs: number
  // «error» when error_count > 0, else the root transaction's
  status: string
}

export interface SentryTraceDetail {
  trace_id: string
  has_root?: boolean
  transaction: {
    id: string
    transaction_name: string
    op: string
    status: string
    start_ts: string
    end_ts: string
    duration_ms: number
    sources?: TelemetrySource[]
    // The root's own span: its children point at it (#6522).
    span_id?: string
    source?: TelemetrySource
    service_name?: string | null
    // The profiler event of this transaction, when the SDK sent a profile (#527).
    profile_uuid?: string | null
  }
  // The same counts as the trace list row (server#540); absent on older servers.
  summary?: SentryTraceCounts
  spans: SentrySpan[]
  related_errors: SentryRelatedError[]
  related_log_count: number
  // Repeated queries of one transaction (#6714): most repeated first.
  n_plus_one?: SentryNPlusOne[]
}

// One N+1 pattern: the same normalized query run `count` times in one
// transaction. `origin` (file:line) is often empty: sentry-laravel sends it
// only for slow queries.
export interface SentryNPlusOne {
  transaction_id: string
  query: string
  count: number
  total_ms: number
  origin: string | null
  span_ids: string[]
}

export interface SentryRelatedError {
  id: string
  exception_type: string
  message?: string
  // When the server received it, whole seconds.
  received_at: string
  // When the error happened, by the event's own timestamp: ISO UTC with
  // milliseconds ("2026-12-10T10:00:00.205Z"); received_at when the event has
  // none. Older servers leave it out: place the error by received_at then.
  event_ts?: string | null
  // The span the error happened in (server#543); older servers leave it out.
  span_id?: string | null
}

// GET /api/traces/{id}/related (server#541): a trace's exceptions and logs in
// one answer, for the trace panel of menu variant C (#9246).
export interface SentryTraceRelatedError extends SentryRelatedError {
  exception_value?: string | null
  // The top frame of the app.
  frame?: { file?: string; function?: string; line?: number } | null
}
// A line of the unified log stream (#9258), the fields the panel shows.
export interface SentryTraceRelatedLog {
  id: string
  source: 'monolog' | 'sentry' | 'otel' | string
  level: string
  level_name?: string
  body: string
  channel?: string
  service_name?: string
  timestamp: string
}
export interface SentryTraceRelated {
  trace_id: string
  exceptions: SentryTraceRelatedError[]
  logs: SentryTraceRelatedLog[]
  logs_total: number
}

export interface SentryLog {
  id: string
  level: string
  severity_number: number | null
  body: string
  trace_id: string | null
  span_id: string | null
  log_ts: string
  attributes: Record<string, unknown> | null
  trace_exists?: boolean
  source?: TelemetrySource
  service_name?: string | null
}

export type SentryMetricType = 'counter' | 'gauge' | 'distribution'

export interface SentryMetricAttribute {
  type: string
  value: unknown
}

export interface SentryMetric {
  id: string
  name: string
  type: SentryMetricType | string
  value: number
  unit: string
  trace_id: string
  span_id: string
  metric_ts: string
  // Neither on servers before 2.23.
  source?: TelemetrySource
  service_name?: string | null
  attributes: Record<string, SentryMetricAttribute | unknown> | null
  // Single measurements behind the point, with their trace (OpenTelemetry).
  exemplars?: { value: number; ts: string; trace_id: string; span_id: string }[]
}

// One metric of the period: GET /api/sentry/metrics/names (server#566).
export interface SentryMetricName {
  name: string
  type: SentryMetricType
  unit: string
  source: TelemetrySource
  services: string[]
  points: number
  // Distinct attribute sets.
  series: number
  last_value: number
  last_ts: string
  // «cumulative», «delta» or empty; set on a gauge, it is an up-down counter.
  temporality: string
  has_buckets: boolean
  has_traces: boolean
  attributes: Record<string, string[]>
}

export type SentryMetricStat =
  | 'increase' | 'rate' | 'avg' | 'min' | 'max' | 'last' | 'p50' | 'p95' | 'p99'

// A line of a metric's chart: an array per statistic, null where nothing came.
export type SentryMetricLine = { label: string; other: boolean } & Partial<
  Record<SentryMetricStat, (number | null)[]>
>

// GET /api/sentry/metrics/series: step i starts at `from + i * step`, Unix seconds.
export interface SentryMetricChart {
  name: string
  type: SentryMetricType
  unit: string
  source: TelemetrySource
  from: number
  step: number
  steps: number
  partial: boolean
  by: string
  series_total: number
  series: SentryMetricLine[]
  resets: number[]
  exemplars: { t: number; value: number; trace_id: string; span_id: string; label: string }[]
}

// Calls per time bucket of the period (service map and flow).
export interface SentryGraphBucket {
  t: string
  count: number
  errors: number
}

// One trace through a service-map edge, errors first then newest.
export interface SentryServiceMapTrace {
  trace_id: string
  start_ts: string
  duration_ms: number
  is_error: boolean
}

// Requests, errors and speed of a node or an edge over the period (#6532).
export interface SentryServiceMapStats {
  request_count: number
  error_count: number
  error_rate?: number
  rpm?: number
  avg_duration_ms: number | null
  p95_duration_ms?: number | null
  buckets?: SentryGraphBucket[]
}

export interface SentryServiceMapNode extends SentryServiceMapStats {
  id: string
  label: string
  // service: sends traces; external: a host or database it calls.
  kind?: 'service' | 'external' | string
}

export interface SentryServiceMapEdge extends SentryServiceMapStats {
  source: string
  target: string
  op_type: string
  trace_count?: number
  // The first 20; the rest from GET /api/sentry/service-map/edge.
  traces?: SentryServiceMapTrace[]
}

export interface SentryServiceMap {
  from?: string
  to?: string
  bucket_seconds?: number
  window_minutes: number
  nodes: SentryServiceMapNode[]
  edges: SentryServiceMapEdge[]
}

export interface SentryServiceMapEdgeTraces {
  total: number
  traces: SentryServiceMapTrace[]
}


// One trace's calls in time order: GET /api/sentry/traces/{id}/sequence.
export interface SentrySequenceCallee {
  service: string
  start_ts: string
  end_ts: string
  duration_ms: number | null
  is_error: boolean
  transaction_id: string | null
}

export interface SentrySequenceCall {
  span_id: string
  from: string
  to: string
  op_type: string
  description: string
  start_ts: string
  end_ts: string
  duration_ms: number | null
  is_error: boolean
  status: string
  callee: SentrySequenceCallee | null
  // The callee kept working this long after the caller stopped waiting (> 0);
  // null without a callee, ≤ 0 when it finished in time.
  late_ms: number | null
}

export interface SentrySequence {
  trace_id: string
  services: string[]
  calls: SentrySequenceCall[]
}

export interface SentryCounts {
  exceptions: number
  traces: number
  logs: number
  metrics: number
  // Servers before buggregator/server #475 do not send it.
  feedback?: number
}

// What a person wrote in the feedback widget, or a legacy user report (#6604).
export interface SentryFeedback {
  id: string
  project: string
  // The error it is about; '' for feedback sent on its own.
  event_id: string
  feedback_id: string
  name: string
  email: string
  message: string
  url: string
  source: 'feedback' | 'user_report'
  received_at: string
}

export interface SentryExceptionDetail {
  id: string
  event_id: string
  fingerprint: string
  level: string
  handled: boolean | null
  platform: string
  environment: string
  server_name: string
  transaction: string
  release: string
  trace_id: string
  span_id: string
  received_at: string
  event_ts: string
  exceptions: SentryExceptionEntry[]
  breadcrumbs: SentryBreadcrumbEntry[]
  trace_summary: SentryTraceSummary | null
  payload: Record<string, unknown>
}

export interface SentryExceptionEntry {
  position: number
  exception_type: string
  exception_value: string
  mechanism_type: string
  handled: boolean | null
  stacktrace: unknown
}

export interface SentryBreadcrumbEntry {
  type: string
  category: string
  level: string
  message: string
  timestamp: string
  data: unknown
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    total: number
    page: number
    limit: number
  }
}

// Cron monitoring (#6617, buggregator/server #483: modules/sentry/cron_api.go).
// Statuses the SDK or a ping sends, and the ones the server writes itself:
// missed (no check-in in the margin), timeout (in_progress past max_runtime),
// unknown (the slot fell while Buggregator was down).
export type CronRunStatus = 'in_progress' | 'ok' | 'error' | 'missed' | 'timeout' | 'unknown'

export interface CronSchedule {
  type: 'crontab' | 'interval' | string
  // A crontab expression, or the number of an interval as text.
  value: string
  unit?: string
}

export interface CronMonitor {
  project: string
  slug: string
  source: 'sentry' | 'ping' | string
  schedule: CronSchedule | null
  timezone: string
  // Minutes.
  checkin_margin: number
  max_runtime: number
  // '' until the first run.
  last_status: CronRunStatus | ''
  last_checkin_at: string | null
  next_expected_at: string | null
  created_at: string
  // Newest first, at most 20.
  recent: { status: CronRunStatus; started_at: string }[]
}

export interface CronCheckIn {
  id: string
  status: CronRunStatus
  started_at: string
  finished_at: string | null
  duration_ms: number | null
  environment: string
  trace_id: string
  source: string
  // The tail of a ping's body (the job's output).
  body: string
  // A row the server wrote (missed, unknown); expected_at is its slot.
  server_made: boolean
  expected_at: string | null
}

// Queue jobs (#6713, buggregator/server #493: modules/sentry/api_queues.go),
// from `queue.process` transactions. One row per job: attempts grouped by
// the message id; the status is the last attempt's ("ok" or a failure).
// Sentry sends an attempt only when it ends: no running jobs.
export interface QueueJob {
  // The message id, or the transaction id of a job without one.
  id: string
  message_id: string | null
  job: string
  queue: string
  connection: string
  status: string
  failed: boolean
  attempts: number
  failed_attempts: number
  retried: boolean
  duration_ms: number | null
  // Time the job waited in the queue before its first attempt; null when that
  // one is not stored. Before 2.24.0: the last attempt's value.
  latency_ms: number | null
  started_at: string | null
  finished_at: string | null
  trace_id: string
  transaction_id: string
  project: string
}

export interface QueueSummary {
  jobs: number
  failed: number
  retried: number
  attempts: number
  avg_duration_ms: number | null
  queues: { queue: string; jobs: number; failed: number }[]
}

export interface QueueAttemptError {
  // The error event id: the Sentry exception page.
  id: string
  exception_type: string | null
  exception_value: string | null
  event_ts: string
}

export interface QueueAttempt {
  transaction_id: string
  trace_id: string
  attempt: number
  status: string
  failed: boolean
  duration_ms: number | null
  // As the SDK sent it: sentry-laravel counts a retry's from the first queuing.
  latency_ms: number | null
  started_at: string | null
  finished_at: string | null
  // The pause before this attempt; null for the first.
  gap_ms: number | null
  errors: QueueAttemptError[]
}

export interface QueueJobDetail extends QueueJob {
  attempt_list: QueueAttempt[]
  // The request that queued the job, when its queue.publish span is stored.
  dispatched_by: {
    transaction_id: string
    trace_id: string
    transaction_name: string
    start_ts: string | null
  } | null
}
