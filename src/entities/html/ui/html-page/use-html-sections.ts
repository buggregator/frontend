import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { htmlTitle } from '../../lib/html-event'
import type { HtmlPayload } from '../../types'
import HtmlPageFrame from './html-page-frame.vue'
import HtmlPageSource from './html-page-source.vue'

// The parts of an HTML page, for any page that shows one.
export const useHtmlSections = (source: MaybeRefOrGetter<NormalizedEvent<HtmlPayload>>) => {
  const sections = computed<EventSection[]>(() => {
    const { payload } = toValue(source)
    const html = payload.html ?? ''
    return [
      { id: 'preview', label: 'Page', component: HtmlPageFrame, props: { html, title: htmlTitle(payload) }, place: 'main' },
      { id: 'source', label: 'Source', component: HtmlPageSource, props: { html }, place: 'main' }
    ]
  })

  return { sections }
}
