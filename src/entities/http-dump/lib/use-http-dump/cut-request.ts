import type { HttpDump } from '../../types'

// frontend#422: Trap keeps only the start of a long request (trap#418) and
// says so in the payload. A request without these flags is whole.

export const formatBytes = (n: number): string => {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

// Trap counts bytes, the body here is text: count it back in bytes.
const byteLength = (s: string) => new TextEncoder().encode(s).length

// A request, or an answer of the mock server: the same two flags.
type Body = Pick<HttpDump['request'], 'body' | 'body_truncated' | 'body_size'>

export const isBodyCut = (req: Body): boolean => req.body_truncated === true

// The size of the whole body: what Trap measured, else what came.
export const bodyBytes = (req: Body): number =>
  isBodyCut(req) && typeof req.body_size === 'number' ? req.body_size : byteLength(req.body || '')

export const bodyCutNote = (req: Body): string | null =>
  isBodyCut(req)
    ? `Body cut at ${formatBytes(byteLength(req.body || ''))}${
      typeof req.body_size === 'number' ? ` of ${formatBytes(req.body_size)}` : ''
    }`
    : null

export const cutNotes = (req: HttpDump['request']) => ({
  body: bodyCutNote(req),
  post: req.post_truncated === true ? 'Form fields cut: long values are shortened or some fields left out' : null,
  files: req.files_truncated === true ? 'File list cut: some files are left out or their names shortened' : null,
})
