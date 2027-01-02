import { vi } from 'vitest'

// For the specs of pages with live notices: the channel, the server, the width.

type Handler = (ctx: unknown) => void
export const handlers = new Map<Handler, string>()
export const centrifugeMock = {
  useCentrifuge: () => ({
    centrifuge: {
      on: (name: string, h: Handler) => handlers.set(h, name),
      removeListener: (_: string, h: Handler) => handlers.delete(h)
    }
  })
}
export const publish = (event: string, data: unknown) =>
  handlers.forEach((name, h) => name === 'publication' && h({ data: { event, data } }))

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

export const asked: string[] = []
/** What the server answers below `prefix`: by «GET path?query», null is a 404. */
export const serveAt = (prefix: string, answer: (path: string, url: URL, init?: RequestInit) => unknown) => {
  asked.length = 0
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    const url = new URL(input, 'http://localhost')
    const path = url.pathname.replace(prefix, '')
    asked.push(`${init?.method ?? 'GET'} ${path}${url.search}`)
    const body = await answer(path, url, init)
    if (body instanceof Response) return body
    return body === null ? json({ error: 'not found' }, 404) : json(body)
  }))
}
export const setWide = (isWide: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width: 1024px') && isWide, addEventListener: vi.fn(), removeEventListener: vi.fn()
  }))
