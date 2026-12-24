import { describe, expect, it } from 'vitest'
import { attachmentIcon } from './attachment-icon'

describe('attachmentIcon', () => {
  it.each([
    ['photo.JPG', '', 'file-image'],
    ['call.mp3', '', 'file-media'],
    ['backup.tar.gz', '', 'file-archive'],
    ['report.xlsx', '', 'file-table'],
    ['payload.json', '', 'file-code'],
    ['invoice.pdf', '', 'file-text'],
    // The name wins over a type that says nothing.
    ['data.csv', 'application/octet-stream', 'file-table'],
    ['', 'image/png', 'file-image'],
    ['noname', 'text/csv; charset=utf-8', 'file-table'],
    ['noname', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'file-table'],
    ['noname', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'file-text'],
    ['noname', 'text/html', 'file-code'],
    ['noname', 'text/plain', 'file-text'],
    ['noname', 'application/octet-stream', 'file-other'],
    ['noname', '', 'file-other']
  ])('%s, type «%s»: %s', (name, mime, icon) => {
    expect(attachmentIcon(name, mime)).toBe(icon)
  })
})
