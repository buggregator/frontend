import type { PluginFile, PluginListen } from '../types'

/**
 * Whether a plugin has a port of its own. `listen` is not there when its file
 * does not load: then its text tells.
 */
export const isPortPlugin = (
  { listen, state, error }: Pick<PluginFile, 'listen' | 'state'> & { error?: string },
  source = ''
): boolean =>
  !!listen || ((state === 'error' || (state === 'off' && !!error)) && /^(?:(?!--).)*\blisten\s*=/m.test(source))

/** Why a port is not open, in plain words; empty when the server gives no reason. */
export const whyPortClosed = ({ port, reason, by }: PluginListen): string => {
  switch (reason) {
    case 'plugin':
      return `The plugin «${by}» has port ${port} already. Give one of the two another port.`
    case 'server':
      return `Buggregator itself uses port ${port}${by ? ` (${by})` : ''}. Give the plugin another one.`
    case 'taken':
      return `Another program uses port ${port}. Stop that program, or give the plugin another port.`
    case 'denied':
      return `The system does not let Buggregator open port ${port}. Ports below 1024 need extra rights: take a higher one.`
    case 'other':
      return `The system did not open port ${port}.`
    default:
      return ''
  }
}

/** The port in a few words, for the list of facts. */
export const portLine = ({ state, listen }: Pick<PluginFile, 'state' | 'listen'>): string => {
  if (!listen) return ''
  if (listen.open) return `${listen.port}, open`
  return state === 'off' ? `${listen.port}, closed while the plugin is off` : `${listen.port}, not open`
}

/** What Docker needs at the start of the container. */
export const publishPart = (port: number) => `-p ${port}:${port}`

export const isPort = (port: number | null): port is number =>
  port !== null && Number.isInteger(port) && port >= 1 && port <= 65535

const FIRST_PORT = 4010

/** A port no plugin has. */
export const suggestPort = (plugins: Pick<PluginFile, 'listen'>[]): number => {
  const taken = plugins.map((p) => p.listen?.port)
  let port = FIRST_PORT
  while (taken.includes(port)) port++
  return port
}

/** What becomes of its messages while a plugin is off or gone. */
export const withoutPlugin = (
  { listen, takes }: Pick<PluginFile, 'listen' | 'takes'>,
  hasPort = !!listen
): string => {
  if (!hasPort) return 'Its requests are kept under HTTP.'
  return takes ? 'Its port is closed, and its requests are kept under HTTP.' : 'Its port is closed.'
}
