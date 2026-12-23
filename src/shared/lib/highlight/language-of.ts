// File extensions highlight.js does not take as a language name itself.
const BY_EXTENSION: Record<string, string> = { vue: 'html', svelte: 'html', phtml: 'php' }

// The language of a source file; an unknown one shows as plain text.
export const languageOfFile = (path: string): string => {
  const name = path.split(/[?#]/)[0].split(/[/\\]/).pop() ?? ''
  const extension = name.match(/\.(\w+)$/)?.[1].toLowerCase() ?? ''
  return BY_EXTENSION[extension] ?? (extension || 'plaintext')
}

export const languageOfType = (contentType: string | null | undefined): string => {
  const type = contentType?.toLowerCase() ?? ''
  if (type.includes('json')) return 'json'
  if (type.includes('html')) return 'html'
  if (type.includes('xml') || type.includes('svg')) return 'xml'
  if (type.includes('css')) return 'css'
  if (type.includes('javascript')) return 'javascript'
  if (type.includes('yaml')) return 'yaml'
  return 'plaintext'
}

// A captured body ready to show: JSON is laid out whatever its type says;
// markup without a type is known by its first character.
export const bodyCode = (body: string, contentType?: string | null) => {
  try {
    return { code: JSON.stringify(JSON.parse(body), null, 2), language: 'json' }
  } catch {
    const language = languageOfType(contentType)
    const isMarkup = !contentType && body.trimStart().startsWith('<')
    return { code: body, language: isMarkup ? 'html' : language }
  }
}
