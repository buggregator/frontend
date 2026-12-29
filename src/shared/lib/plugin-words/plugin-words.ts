import type { RouteLocationRaw } from 'vue-router'
import { asSentence } from './plain-error'
import { PLUGINS_PATH } from './plugins-path'

// What both the page of plugins and a request a plugin failed on say.

export const pluginLink = (name: string): RouteLocationRaw => ({ path: PLUGINS_PATH, query: { plugin: name } })

/** «Edit» of a plugin, open on this message. */
export const tryLink = (name: string, eventId: string): RouteLocationRaw => ({
  path: PLUGINS_PATH,
  query: { plugin: name, try: eventId }
})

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

/** The same for a message on the port of a plugin. */
export const askToFixMessage = ({ plugin, message, eventId }: Failure): string => {
  const what = eventId ? `the message ${eventId}` : 'a message'
  const check = eventId ? 'try it on this message' : 'try it on a message its clients send'
  return `The Buggregator plugin "${plugin}" could not read ${what} on its port: ${asSentence(message)} Fix the plugin, ${check} without saving and show me the card and the reply. Then save it.`
}

/** The text of a plugin with a port does not load. */
export const askToRepair = ({ plugin, message }: Failure): string =>
  `The text of the Buggregator plugin "${plugin}", which has a port of its own, does not load: ${asSentence(message)} Fix it, try it on a message its clients send without saving and show me the card and the reply. Then save it.`

/** The port is not open: only another port or its owner helps. */
export const askForOtherPort = ({ plugin, message }: Failure): string =>
  `The port of the Buggregator plugin "${plugin}" is not open: ${asSentence(message)} Find a free port, change it in the plugin and save it. Then check that the port is open and tell me its number.`

/** Change a plugin with a port that works. */
export const askToChange = (plugin: string, eventId?: string): string =>
  `I want to change the Buggregator plugin "${plugin}", which has a port of its own. Read its text and ask me what to change. Try the new text${eventId ? ` on the message ${eventId}` : ''} without saving and show me the card and the reply. Then save it.`

type WantedPort = { port: number; sender: string; isContainer?: boolean }

/** For an AI agent connected over MCP: write a plugin with a port of its own. */
export const askForPort = ({ port, sender, isContainer }: WantedPort): string => {
  const from = sender.trim().replace(/\s+/g, ' ').replace(/[.\s]+$/, '')
  return [
    `Write a Lua plugin for Buggregator with a TCP port of its own, ${port}. It makes a readable card of every message that arrives there.`,
    from ? `The messages come from this: ${from}.` : 'Ask me what will send the messages, and for an example of one.',
    'If the sender waits for an answer, the plugin sends it.',
    'Try the plugin on example messages first, without saving, and show me the card and the reply.',
    `Then save it and check that the port is open.${isContainer ? ' Buggregator runs in a container: tell me how to publish the port.' : ''}`
  ].join(' ')
}
