import type { EventSummary } from '@/shared/types'
import type { PluginPayload } from '../types'
import { leadFacts, leadText } from './plugin-event'

// No tone: a red label is only a colour the plugin picked, not a failure.
export const pluginSummary = (payload: PluginPayload): EventSummary => {
  const facts = leadFacts(payload).map(({ name, value }) => `${name} ${value}`)
  return {
    kind: 'Plugin',
    title: payload.title,
    line: [payload.plugin, leadText(payload) || facts.join(', ')].filter(Boolean).join(': ')
  }
}
