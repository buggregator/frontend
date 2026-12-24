import type { NormalizedEvent } from '@/shared/types'
import type { KeyValue } from '@/shared/ui'
import type { Inspector, InspectorError } from '../types'
import { transactionOf } from './inspector-segments'

// What the page says about a transaction beside its time.

type Label = NormalizedEvent<Inspector>['labels'][number]
type Headers = Record<string, unknown>
type Answer = { status_code?: number; version?: string; charset?: string; headers?: Headers | null }

/** How it ended: an HTTP status, or the word the app sent. */
export const resultOf = (payload: Inspector): { text: string; tone?: 'ok' | 'err' } => {
  const text = String(transactionOf(payload).result || 'success')
  if (/^(?:success|ok|[123]\d\d)$/i.test(text)) return { text, tone: 'ok' }
  return { text, tone: /^(?:error|failed|[45]\d\d)$/i.test(text) ? 'err' : undefined }
}

const COLORS = { ok: 'green', err: 'red' } as const

export const inspectorLabels = (payload: Inspector): Label[] => {
  const { text, tone } = resultOf(payload)
  return [transactionOf(payload).type, tone ? { text, color: COLORS[tone] } : text].filter(Boolean)
}

const isEmpty = (value: unknown) =>
  value === undefined || value === null || value === '' || (typeof value === 'object' && !Object.keys(value).length)

// A header sent twice is a list: a row for each value.
const headerRows = (headers?: Headers | null): KeyValue[] =>
  Object.entries(headers ?? {}).flatMap(([label, value]) =>
    Array.isArray(value) ? value.map((one) => ({ label, value: one })) : [{ label, value }]
  )

export const requestRows = (payload: Inspector): KeyValue[] => {
  const http = transactionOf(payload).http
  if (!http) return []
  const { request, url } = http
  const servedBy = [url?.path, url?.port && `port ${url.port}`, url?.protocol].filter(Boolean).join(', ')
  return [
    { label: request?.method || 'GET', value: url?.full || url?.path },
    { label: 'From', value: request?.socket?.remote_address },
    { label: 'Served by', value: servedBy },
    { label: 'Query', value: String(url?.search ?? '').replace(/^\?/, '') },
    { label: 'HTTP version', value: String(request?.version ?? '').replace(/^\//, '') },
    ...headerRows(request?.headers)
  ].filter(({ value }) => !isEmpty(value))
}

export const cookieRows = (payload: Inspector): KeyValue[] =>
  Object.entries(transactionOf(payload).http?.request?.cookies ?? {}).map(([label, value]) => ({ label, value }))

export const responseRows = (payload: Inspector): KeyValue[] => {
  const answer = transactionOf(payload).context?.Response as Answer | undefined
  if (!answer || typeof answer !== 'object') return []
  return [
    { label: 'status', value: answer.status_code },
    { label: 'HTTP version', value: answer.version },
    { label: 'charset', value: answer.charset },
    ...headerRows(answer.headers)
  ].filter(({ value }) => !isEmpty(value))
}

/** What else the app told: a command and its options, a job, the bodies. */
export const contextParts = (payload: Inspector) =>
  Object.entries(transactionOf(payload).context ?? {})
    .filter(([title, value]) => !isEmpty(value) && (title !== 'Response' || !responseRows(payload).length))
    .map(([title, value]) => ({ title, value }))

export const hostText = (payload: Inspector): string => {
  const { hostname, ip, os } = transactionOf(payload).host ?? {}
  return [hostname, ip, os].filter(Boolean).join(', ')
}

export const errorsOf = (payload: Inspector) =>
  (payload as { model: string }[])
    .filter((item): item is InspectorError => item.model === 'error')
    .map(({ message, class: name, file, line }) => ({
      message: message || name || 'Error',
      name: message ? (name ?? '') : '',
      place: file ? [file, line].filter(Boolean).join(':') : ''
    }))
