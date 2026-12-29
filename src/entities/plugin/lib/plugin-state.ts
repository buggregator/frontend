import { formatDate, fromNow } from '@/shared/lib/formats/date-time'
import type { IconName } from '@/shared/ui'
import type { PluginFile, PluginTakes } from '../types'

type Mark = { tone: 'ok' | 'warn' | 'err' | 'off'; icon: IconName; text: string }

const times = (n: number) => (n === 1 ? 'once' : `${n} times`)

/** The state of a plugin in a word or two. */
export const pluginMark = (plugin: PluginFile): Mark => {
  switch (plugin.state) {
    case 'error':
      return { tone: 'err', icon: 'error', text: 'File does not load' }
    case 'paused':
      return {
        tone: 'warn',
        icon: 'pause',
        text: plugin.paused_until ? `Paused until ${formatDate(plugin.paused_until, 'HH:mm:ss')}` : 'Paused'
      }
    case 'stopped':
      return { tone: 'err', icon: 'stop', text: 'Stopped' }
    case 'off':
      return { tone: 'off', icon: 'plug-off', text: 'Off' }
    default:
      return plugin.last_error
        ? { tone: 'warn', icon: 'alert', text: `Failed ${times(Math.max(plugin.failed, 1))}` }
        : { tone: 'ok', icon: 'check', text: 'Works' }
  }
}

/** «17 cards, last 26 minutes ago». */
export const pluginUse = ({ taken, last_taken_at }: PluginFile): string => {
  if (!taken) return 'no cards yet'
  const cards = `${taken} ${taken === 1 ? 'card' : 'cards'}`
  return last_taken_at ? `${cards}, last ${fromNow(last_taken_at)}` : cards
}

const conditions = (what: string, fields: PluginTakes['headers']) =>
  Object.entries(fields ?? {}).map(([name, value]) =>
    value === true ? `${what} ${name}` : `${what} ${name} = ${value}`
  )

/** What a plugin takes, a line for each condition. */
export const takesLines = ({ takes, has_match }: Pick<PluginFile, 'takes' | 'has_match'>): string[] => {
  const place = [takes?.method, takes?.path].filter(Boolean).join(' ')
  return [
    ...(place ? [place] : []),
    ...conditions('header', takes?.headers),
    ...conditions('JSON', takes?.body),
    ...(has_match ? ['and what its match function says'] : [])
  ]
}

/** Why a try-out made no card, from the condition that did not hold. */
export const notTakenWhy = (why: string): string => {
  const [part, ...rest] = why.split('.')
  const name = rest.join('.')
  if (part === 'method') return 'The method in takes is another one.'
  if (part === 'path') return 'The path in takes is another one.'
  if (part === 'headers') return `The header ${name} is not there, or has another value than takes asks for.`
  if (part === 'body') return `The JSON does not have what takes asks for: ${name}.`
  if (part === 'match') return 'Its match function said no.'
  return why
}
