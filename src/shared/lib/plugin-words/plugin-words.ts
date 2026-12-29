import type { RouteLocationRaw } from 'vue-router'
import { asSentence } from './plain-error'
import { PLUGINS_PATH } from './plugins-path'

// What both the page of plugins and a request a plugin failed on say.

export const pluginLink = (name: string): RouteLocationRaw => ({ path: PLUGINS_PATH, query: { plugin: name } })

type Failure = { plugin: string; message: string; eventId?: string | null }

/** For an AI agent connected over MCP: repair a plugin. */
export const askToFix = ({ plugin, message, eventId }: Failure): string => {
  const where = eventId ? ` on the request ${eventId}` : ''
  const check = eventId
    ? 'Fix the plugin, try it on this request and show me the card.'
    : 'Fix the plugin and try it on a caught request it takes.'
  return `The Buggregator plugin "${plugin}" failed${where}: ${asSentence(message)} ${check} Then save it.`
}

type Wanted = { eventId: string; method: string; path: string; name: string }

/** For an AI agent connected over MCP: write a plugin for a caught request. */
export const askForCard = ({ eventId, method, path, name }: Wanted): string =>
  `Look at the request ${eventId} (${method} ${path}) in Buggregator and write a Lua plugin that turns it into a readable card. Try the plugin on this request first and show me the card. Then save it as "${name}".`
