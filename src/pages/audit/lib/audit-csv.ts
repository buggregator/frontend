import { auditActionLabel, auditResult, isAuditRoute } from './audit-labels'
import type { AuditEntry } from './use-audit-log'

// A cell that starts like a formula would run in a spreadsheet, and a part of
// the log is what strangers sent (the name they tried to sign in with).
const cell = (value: string | number): string => {
  const text = String(value)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const COLUMNS = ['Time (UTC)', 'Who', 'What', 'Details', 'Result', 'Status', 'Address']

export const auditCsv = (rows: AuditEntry[]): string =>
  [
    COLUMNS,
    ...rows.map((row) => [
      row.at,
      row.user || 'guest',
      isAuditRoute(row.action) ? row.action : auditActionLabel(row.action),
      row.target,
      auditResult(row),
      row.status,
      row.ip
    ])
  ]
    .map((line) => line.map(cell).join(','))
    .join('\r\n')
