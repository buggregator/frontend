import type { LanguageFn, Mode } from 'highlight.js'

const KEY = /^[ \t]*(?:export[ \t]+)?[\w.-]+/
const EQUALS = /[ \t]*=[ \t]*/

// `.env` and Java `.properties`: highlight.js knows neither, its bash leaves
// `KEY=value` uncoloured. A value ends at the line end or at ` #`.
export const dotenv: LanguageFn = (hljs) => ({
  name: 'dotenv',
  aliases: ['env', 'properties'],
  contains: [
    {
      match: [KEY, EQUALS, /(?:true|false|null|\d+(?:\.\d+)?)(?=[ \t]*(?:#|$))/],
      scope: { 1: 'attr', 3: 'literal' }
    },
    { match: [KEY, EQUALS, /.+?(?=[ \t]+#|$)/], scope: { 1: 'attr', 3: 'string' } },
    hljs.COMMENT(/#/, /$/)
  ]
})

const HTTP_PARTS: Mode[] = [
  {
    match: [/^[A-Z]+/, /[ \t]+/, /\S+/, /[ \t]+/, /HTTP\/[\d.]+/],
    scope: { 1: 'keyword', 3: 'string', 5: 'meta' }
  },
  { match: [/^HTTP\/[\d.]+/, /[ \t]+/, /\d{3}/], scope: { 1: 'meta', 3: 'number' } },
  { match: [/^[\w-]+/, /:[ \t]*/, /.+/], scope: { 1: 'attribute', 3: 'string' } },
  // An empty line ends the headers; the body stays plain.
  { begin: /^\r?\n/, endsWithParent: true }
]

// highlight.js's own `http` guesses the body's language among all it knows,
// too slow for a large dump, and colours no headers without a start line.
export const http: LanguageFn = () => ({ name: 'http', contains: HTTP_PARTS })
