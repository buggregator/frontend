import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { hasEntries, messageTitle } from '../../lib'
import type { Monolog } from '../../types'
import MonologPageJson from './monolog-page-json.vue'
import MonologPageMessage from './monolog-page-message.vue'

// The parts of a log record, for any page that shows one.
export const useMonologSections = (source: MaybeRefOrGetter<NormalizedEvent<Monolog>>) => {
  const parts = computed<(EventSection | false)[]>(() => {
    const { message, context, extra } = toValue(source).payload
    const place = 'main' as const
    return [
      // The title shows a short message whole.
      !!messageTitle(message).rest && { id: 'message', label: 'Message', component: MonologPageMessage, props: { message }, place },
      hasEntries(context) && { id: 'context', label: 'Context', component: MonologPageJson, props: { title: 'Context', value: context }, place },
      hasEntries(extra) && { id: 'extra', label: 'Extra', component: MonologPageJson, props: { title: 'Extra', value: extra }, place }
    ]
  })
  const sections = computed(() => parts.value.filter((s): s is EventSection => !!s))

  return { sections }
}
