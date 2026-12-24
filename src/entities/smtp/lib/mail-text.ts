import type { SMTP, SMTPUser } from '../types'
import type { MimeNode } from './use-smtp-analytics'

// «Anna <anna@x.test>, boss@x.test»: Bcc comes as plain addresses.
export const peopleText = (list?: Array<string | SMTPUser>): string =>
  (list ?? [])
    .map((u) => (typeof u === 'string' ? u : u.name ? `${u.name} <${u.email}>` : u.email))
    .filter(Boolean)
    .join(', ')

// The structure of a mail as an indented list of types.
export const mimeText = (node: MimeNode, depth = 0): string =>
  [
    `${'  '.repeat(depth)}${node.contentType}${node.encoding ? ` (${node.encoding})` : ''}`,
    ...node.children.map((child) => mimeText(child, depth + 1))
  ].join('\n')

export const formatText = ({ html, text }: Pick<SMTP, 'html' | 'text'>): string => {
  if (html && text) return 'HTML and text'
  if (html) return 'HTML'
  return text ? 'Text' : ''
}
