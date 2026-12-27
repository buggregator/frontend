import type { HttpDump } from '../../types'
import { isLeftOut } from './build-curl-command'
import { cutNotes } from './cut-request'
import { withSlash } from './with-slash'

/** The captured request as text, with notes on top when parts of it were cut. */
export const buildRawHttp = (payload: HttpDump): string => {
  const req = payload.request
  const cut = cutNotes(req)
  const notes = [cut.body, cut.post, cut.files].filter(Boolean)
  let raw = notes.map((n) => `# ${n}\n`).join('')
  raw += `${req.method} ${withSlash(req.uri)} HTTP/1.1\n`

  for (const [key, val] of Object.entries(req.headers || {})) {
    if (isLeftOut(payload, key, val)) continue
    raw += `${key}: ${Array.isArray(val) ? val[0] : val}\n`
  }

  return req.body ? `${raw}\n${req.body}` : raw
}
