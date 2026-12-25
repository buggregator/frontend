// GET /api/related: what else belongs to the request of an event or a trace.

/** One thing that happened: an event of the feed, a request, a failed span or a log line. */
export type RelatedItem = {
  time: string
  // From the event it was asked for; negative: before it.
  offset_ms: number
  // exception, transaction, span, log, http, mail, dump, profile; another
  // event of the feed: its type.
  kind: string
  id: string
  title?: string
  level?: string
  is_error?: boolean
  duration_ms?: number
  service?: string
  project?: string
  trace_id?: string
  matched_by: 'anchor' | 'trace' | 'request_id' | 'time'
  // The type of an event of the feed, `id` is its uuid then. None: a row of
  // the traces or the logs.
  type?: string
}

export type RelatedAnswer = {
  trace_ids: string[]
  // Tied by an id, the event itself among them.
  items: RelatedItem[]
  // Only close in time to some part of it, none from another machine.
  nearby: RelatedItem[]
  // Items by kind, those over the limit too.
  counts: Record<string, number>
  // Some kind has more than the server reads.
  truncated: boolean
}

/** Where to start: an event of any type, or a trace. */
export type RequestStart = { uuid: string } | { traceId: string }
