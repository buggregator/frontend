import type { IconName } from '../icon-svg'

// First match wins: a name is surer than a type, many clients send
// application/octet-stream for everything.
const KINDS: [IconName, RegExp, RegExp][] = [
  ['file-image', /\.(?:png|jpe?g|gif|webp|avif|svg|bmp|ico|tiff?|heic)$/i, /^image\//],
  ['file-media', /\.(?:mp[34]|m4[av]|wav|ogg|flac|webm|mov|avi|mkv)$/i, /^(?:audio|video)\//],
  ['file-archive', /\.(?:zip|gz|tgz|tar|bz2|xz|zst|7z|rar)$/i, /zip|x-tar|x-7z|x-rar|compressed/],
  ['file-table', /\.(?:csv|tsv|xlsx?|ods)$/i, /csv|spreadsheet|ms-excel/],
  [
    'file-code',
    /\.(?:json|xml|ya?ml|toml|html?|css|scss|[cm]?[jt]sx?|vue|php|py|rb|go|rs|java|kt|cs|c|cpp|h|sh|sql)$/i,
    /json|[/+]xml|javascript|yaml|^text\/(?:html|css)$/
  ],
  ['file-text', /\.(?:txt|md|log|pdf|docx?|odt|rtf|ics|eml)$/i, /^text\/|pdf|msword|wordprocessing|opendocument\.text/]
]

export const attachmentIcon = (name: string, mime = ''): IconName => {
  const byName = KINDS.find(([, ending]) => ending.test(name))
  const byType = KINDS.find(([, , type]) => type.test(mime.toLowerCase().split(';')[0].trim()))
  return (byName ?? byType)?.[0] ?? 'file-other'
}
