import { describe, expect, it } from 'vitest'
import { auditCsv } from './audit-csv'
import type { AuditEntry } from './use-audit-log'

const entry = (over: Partial<AuditEntry>): AuditEntry => ({
  id: 1, at: '2026-11-22T10:00:00Z', user_id: 'u', user: 'ann@example.test', action: 'login', target: '', status: 200, ip: '10.0.0.1', ...over
})
const lines = (rows: AuditEntry[]) => auditCsv(rows).split('\r\n')

describe('auditCsv', () => {
  it('a line of names, then one line per record', () => {
    expect(lines([entry({}), entry({ user: '', action: 'PUT /api/projects/shop', status: 403 })])).toEqual([
      'Time (UTC),Who,What,Details,Result,Status,Address',
      '2026-11-22T10:00:00Z,ann@example.test,Signed in,,done,200,10.0.0.1',
      '2026-11-22T10:00:00Z,guest,PUT /api/projects/shop,,refused,403,10.0.0.1'
    ])
  })

  it('keeps commas, quotes and line breaks inside their cell', () => {
    expect(auditCsv([entry({ target: 'a, "b"\nc' })])).toContain(',"a, ""b""\nc",')
  })

  it.each(['=1+1', '+1', '-1', '@SUM(A1)'])('«%s» is text for a spreadsheet, not a formula', (target) => {
    expect(auditCsv([entry({ target })])).toContain(`,'${target},`)
  })
})
