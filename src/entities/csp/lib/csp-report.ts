import type { NormalizedEvent } from '@/shared/types'
import type { CspPayload, CspReport } from '../types'

// Words a person reads in the card and on the page (#6604).

export const isCspViolation = (r: CspReport) => r.type === 'csp-violation' || !!r.directive

export const isReportOnly = (r: CspReport) => r.disposition === 'report'

// A page or a file without its scheme.
export const pageText = (url = ''): string => {
  if (!url) return ''
  try {
    const u = new URL(url)
    return `${u.host}${u.pathname === '/' && !u.search ? '' : u.pathname}${u.search}`
  } catch {
    return url
  }
}

// What each rule is about, with the word before the address.
const SUBJECTS: Record<string, string> = {
  'script-src': 'A script from',
  'worker-src': 'A worker from',
  'style-src': 'A style from',
  'img-src': 'An image from',
  'font-src': 'A font from',
  'media-src': 'A sound or video from',
  'object-src': 'A plugin from',
  'manifest-src': 'A manifest from',
  'connect-src': 'A request to',
  'frame-src': 'A frame with',
  'child-src': 'A frame with',
  'form-action': 'A form sent to'
}
const INLINE: Record<string, string> = {
  'script-src-attr': 'An inline event handler',
  'script-src': 'An inline script',
  'style-src': 'An inline style'
}

/** «script-src» of «script-src-elem». */
export const ruleFamily = (directive = '') => directive.replace(/-(?:elem|attr)$/, '')

const subjectOf = ({ directive = '', blocked = '' }: CspReport): string => {
  const family = ruleFamily(directive)
  if (blocked === 'inline') return INLINE[directive] ?? INLINE[family] ?? 'Inline code'
  if (blocked === 'eval') return 'eval()'
  if (blocked === 'wasm-eval') return 'WebAssembly'
  // Browsers send only the scheme of data:, blob: and the like.
  const address = /^[a-z][a-z0-9+.-]*$/.test(blocked) ? `${blocked}:` : pageText(blocked)
  return SUBJECTS[family] ? `${SUBJECTS[family]} ${address}` : address
}

/** One line: «An inline script was blocked» or what the browser said. */
export const reportTitle = (r: CspReport): string => {
  if (!isCspViolation(r)) return (r.message || r.type || 'Report').replace(/\.$/, '')
  if (!r.blocked) return `The page broke ${r.directive || 'its policy'}`
  const family = ruleFamily(r.directive)
  const isKnown = SUBJECTS[family] || /^(?:inline|eval|wasm-eval)$/.test(r.blocked)
  return `${subjectOf(r)} ${isReportOnly(r) ? 'would be' : 'was'} blocked${isKnown ? '' : ` by ${r.directive}`}`
}

export const sourceText = (r: CspReport): string => {
  if (!r.source_file) return ''
  const pos = [r.line, r.column].filter((n): n is number => (n ?? 0) > 0).join(':')
  return pos ? `${r.source_file}:${pos}` : r.source_file
}

/** What happened: blocked is an error, the rest a warning. */
export const reportState = (r: CspReport): { text: string; tone: 'err' | 'warn' } => {
  if (!isCspViolation(r)) return { text: r.type || 'report', tone: 'warn' }
  return isReportOnly(r) ? { text: 'report-only', tone: 'warn' } : { text: 'blocked', tone: 'err' }
}

type Label = NormalizedEvent<CspPayload>['labels'][number]

export const cspLabels = (reports: CspReport[]): Label[] => {
  const states = new Map(reports.map((r) => [reportState(r).text, reportState(r).tone]))
  const rules = new Set(reports.flatMap((r) => r.directive || []))
  return [...[...states].map(([text, tone]) => ({ text, color: tone === 'err' ? ('red' as const) : ('amber' as const) })), ...rules]
}
