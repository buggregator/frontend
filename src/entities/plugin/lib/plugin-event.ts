import { previewText } from '@/shared/lib/formats/preview-text'
import type { TagTone } from '@/shared/ui'
import type { PluginBlock, PluginLabel, PluginPayload, UnknownBlock } from '../types'

const TONES: Partial<Record<string, TagTone>> = { red: 'err', yellow: 'warn', green: 'ok', blue: 'info' }

export const labelTone = ({ color }: PluginLabel): TagTone | undefined => TONES[color ?? '']

const BLOCKS: string[] = ['text', 'labels', 'keyvalue', 'table', 'code'] satisfies PluginBlock['type'][]

export const isKnownBlock = (block: PluginBlock | UnknownBlock): block is PluginBlock => BLOCKS.includes(block.type)

type BlockOf<T extends PluginBlock['type']> = Extract<PluginBlock, { type: T }>

const firstOf = <T extends PluginBlock['type']>({ blocks }: PluginPayload, type: T) =>
  blocks?.find((block): block is BlockOf<T> => block.type === type)

/** What the card says first: the text the plugin put on it, in one line. */
export const leadText = (payload: PluginPayload): string =>
  payload.error ? 'The plugin could not read it. Its bytes are kept.' : previewText(firstOf(payload, 'text')?.text, 200)

const FACTS = 4

/** The first values of the card, for a place with room for one line. */
export const leadFacts = (payload: PluginPayload): { name: string; value: string }[] =>
  (firstOf(payload, 'keyvalue')?.items ?? [])
    .filter(({ value }) => value !== '')
    .slice(0, FACTS)
    .map(({ key, value }) => ({ name: previewText(key, 40), value: previewText(value, 60) }))
