import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { useHttpDumpEvent } from '../../lib'
import type { HttpDump } from '../../types'
import { HttpNotes } from '../http-notes'
import { HttpRequestPanel } from '../http-request-panel'
import { HttpResponsePanel } from '../http-response-panel'
import HttpPageRaw from './http-page-raw.vue'

// The parts of an HTTP dump, for any page that shows one.
export const useHttpSections = (source: MaybeRefOrGetter<NormalizedEvent<HttpDump>>) => {
  const event = computed(() => toValue(source))
  const { hasResponse } = useHttpDumpEvent(event)

  const parts = computed<(EventSection | false)[]>(() => {
    const { payload } = event.value
    const props = { event: event.value }
    const place = 'main' as const
    return [
      !!(payload.error || payload.proxy_rule || payload.mock || payload.plugin_error) && { id: 'notes', label: 'Who answered', component: HttpNotes, props: { payload, eventId: String(event.value.id) }, place: 'top' as const },
      // An answered request opens on its answer.
      hasResponse.value && { id: 'response', label: 'Response', component: HttpResponsePanel, props, place },
      { id: 'request', label: 'Request', component: HttpRequestPanel, props, place },
      { id: 'raw', label: 'Raw', component: HttpPageRaw, props, place }
    ]
  })
  const sections = computed(() => parts.value.filter((s): s is EventSection => !!s))

  return { sections }
}
