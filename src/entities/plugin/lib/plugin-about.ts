import { REST_API_URL } from '@/shared/lib/io'

export type AboutPart = { type: 'text' | 'command'; text: string }

const page = () => window.location
/** Where services send to: the server behind this page. */
export const serverOrigin = () => new URL(REST_API_URL || page().origin, page().origin).origin

// A file cannot know where its server is: it says 127.0.0.1 and port 8000.
const here = (command: string) =>
  command
    .replace(/http:\/\/(?:127\.0\.0\.1|localhost):8000\b/g, () => serverOrigin())
    .replace(/(^|[\s/@=])(?:127\.0\.0\.1|localhost)(?=[\s:/]|$)/g, (_, before) => before + new URL(serverOrigin()).hostname)

/**
 * The comment at the top of a plugin's file: what it is and how to send to it.
 * A line set in by two spaces or more is a command, as in the ready plugins;
 * «name: words» is not.
 */
export const aboutParts = (source: string): AboutPart[] => {
  const parts: AboutPart[] = []
  let isGoingOn = false
  for (const line of source.split(/\r?\n/)) {
    if (!/^--(?!\[=*\[)/.test(line)) break
    const said = line.slice(2)
    const text = said.trim()
    const last = parts.at(-1)
    if (isGoingOn && last) {
      last.text += `\n${here(said.trimEnd())}`
    } else if (/^\s{2,}\S/.test(said) && !/^[\w.-]+:\s/.test(text)) {
      parts.push({ type: 'command', text: here(text) })
    } else if (last?.type === 'text') {
      last.text += `\n${text}`
    } else if (text) {
      parts.push({ type: 'text', text })
    }
    isGoingOn = parts.at(-1)?.type === 'command' && text.endsWith('\\')
  }
  return parts
}

/** «Stripe webhooks: https://…» → «Stripe webhooks». */
export const readyTitle = (title: string) => title.replace(/:?\s*(?:https?:\/\/\S+)?$/, '')
