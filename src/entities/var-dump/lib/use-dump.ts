import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useIdeLink } from '@/shared/lib/helpers/use-ide-link'
import type { NormalizedEvent } from '@/shared/types'
import type { VarDump } from '../types'
import { sourceLink } from './source-link'

// What a dump is and where it was made, for its card and its page.
export const useDump = (event: MaybeRefOrGetter<NormalizedEvent<VarDump>>) => {
  const { buildLink, isSettingsLinkPreferred } = useIdeLink()

  const dump = computed(() => toValue(event).payload?.payload)
  const context = computed(() => toValue(event).payload?.context)
  const value = computed(() => ({
    value: dump.value?.value ?? '',
    type: String(dump.value?.type || 'string'),
    language: dump.value?.language || undefined
  }))
  const label = computed(() => dump.value?.label || '')

  const source = computed(() => {
    const from = context.value?.source
    if (!from?.file) return null
    return {
      text: from.line ? `${from.file}:${from.line}` : from.file,
      href: sourceLink(from, buildLink, isSettingsLinkPreferred.value)
    }
  })

  // «dump» of a class is markup of the dumper; the copy is its text. A string
  // or a code may have such markup of its own.
  const text = computed(() => {
    const raw = String(value.value.value)
    if (['string', 'code'].includes(value.value.type) || !raw.includes('sf-dump')) return raw
    const page = new DOMParser().parseFromString(raw, 'text/html')
    page.querySelectorAll('script, style').forEach((el) => el.remove())
    return page.body.textContent?.trim() ?? ''
  })

  return { value, label, source, context, text }
}
