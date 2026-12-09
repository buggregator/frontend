import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { HttpDump } from '../../types'
import { buildCurlCommand } from './build-curl-command'
import { cutNotes, formatBytes } from './cut-request'
import { useHttpDumpEvent } from './use-http-dump-event'

// frontend#422: Trap keeps only the start of a long body (trap#418) and says so.
const dump = (request: Partial<HttpDump['request']>) =>
  ({
    received_at: '2026-12-09 12:00:00',
    host: '127.0.0.1:8000',
    request: { method: 'POST', uri: 'hooks', headers: {}, body: '', query: {}, post: {}, cookies: {}, files: [], ...request },
  }) as HttpDump

const cutBody = { body: 'x'.repeat(131_072), body_truncated: true, body_size: 5_242_880 }

describe('a request Trap cut', () => {
  it('formats sizes as the body tag does', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(131_072)).toBe('128.0 KB')
    expect(formatBytes(5_242_880)).toBe('5.0 MB')
  })

  it('says what was cut', () => {
    expect(cutNotes(dump(cutBody).request)).toEqual({
      body: 'Body cut at 128.0 KB of 5.0 MB',
      post: null,
      files: null,
    })
    const notes = cutNotes(dump({ post_truncated: true, files_truncated: true }).request)
    expect(notes.post).toBe('Form fields cut: long values are shortened or some fields left out')
    expect(notes.files).toBe('File list cut: some files are left out or their names shortened')
  })

  it('a whole request: no notes, as before', () => {
    expect(cutNotes(dump({ body: '{}' }).request)).toEqual({ body: null, post: null, files: null })
  })

  it('cURL says the body is only its start', () => {
    const cmd = buildCurlCommand(dump(cutBody), 'http://ui')
    expect(cmd.split('\n')[0]).toBe('# Body cut at 128.0 KB of 5.0 MB: this command sends only its start, not the original request.')
    expect(cmd).toContain('curl -X POST')
  })

  it('cURL of a cut form says so', () => {
    const cmd = buildCurlCommand(
      dump({ headers: { 'Content-Type': ['multipart/form-data; boundary=x'] }, post: { a: '1' }, post_truncated: true }),
      'http://ui',
    )
    expect(cmd.split('\n')[0]).toBe('# Form fields cut: long values are shortened or some fields left out. This command does not send the original request.')
  })

  it('the card and the page show the real size; raw HTTP carries the note', () => {
    const e = useHttpDumpEvent(ref({ payload: dump(cutBody) } as unknown as NormalizedEvent<HttpDump>))
    expect(e.bodySize.value).toBe('5.0 MB')
    expect(e.bodyCut.value).toBe('Body cut at 128.0 KB of 5.0 MB')
    expect(e.rawHttp.value.split('\n')[0]).toBe('# Body cut at 128.0 KB of 5.0 MB')
  })

  it('raw HTTP notes a cut file list too', () => {
    const e = useHttpDumpEvent(ref({ payload: dump({ files_truncated: true }) } as unknown as NormalizedEvent<HttpDump>))
    expect(e.rawHttp.value.split('\n')[0]).toBe('# File list cut: some files are left out or their names shortened')
    expect(e.copyCut.value).toBeNull()
  })
})
