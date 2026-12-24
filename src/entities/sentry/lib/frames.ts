import { languageOfFile } from '@/shared/lib/highlight'
import type { CodeLine } from '@/shared/ui/code-lines'
import type { SentryException, SentryFrame } from '../types'

// sentry-go sends only `abs_path`; most SDKs send `filename` (#7098). Sentry's
// node integration writes `app:///server.js`: the path inside the app is shown.
export const frameFile = (frame: SentryFrame): string =>
  (frame.filename || frame.abs_path || '').replace(/^app:\/\/+/, '')

// The place of an error: the newest frame of the app with source code, then the
// newest with source (PHP sends the source of libraries too), then the newest of
// the app, then the newest.
export const topFrame = (exception?: SentryException): SentryFrame | undefined => {
  const frames = [...(exception?.stacktrace?.frames ?? [])].reverse()
  return (
    frames.find((f) => f.in_app && f.context_line) ??
    frames.find((f) => f.context_line) ??
    frames.find((f) => f.in_app) ??
    frames[0]
  )
}

const list = (lines: unknown): string[] => (Array.isArray(lines) ? lines.map((l) => l ?? '') : [])

export type FrameSnippet = { lines: CodeLine[]; active: number; language: string }

// The line that broke with a little code around it; nothing when the SDK sent none.
export const frameSnippet = (
  frame: SentryFrame | undefined,
  before = 2,
  after = 1
): FrameSnippet | null => {
  if (!frame?.context_line) return null
  const active = frame.lineno ?? 0
  const pre = list(frame.pre_context).slice(-before)
  const texts = [...pre, frame.context_line, ...list(frame.post_context).slice(0, after)]
  return {
    lines: texts.map((text, i) => ({ number: active - pre.length + i, text })),
    active,
    language: languageOfFile(frameFile(frame))
  }
}
