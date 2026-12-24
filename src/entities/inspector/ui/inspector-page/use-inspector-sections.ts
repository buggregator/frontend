import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { contextParts, cookieRows, requestRows, responseRows } from '../../lib/inspector-details'
import { readSegments, toNumber, transactionOf } from '../../lib/inspector-segments'
import type { Inspector } from '../../types'
import { InspectorTimeline } from '../inspector-timeline'
import InspectorContext from './inspector-context.vue'
import InspectorRows from './inspector-rows.vue'

// The parts of a transaction, for any page that shows one, one under another.
export const useInspectorSections = (event: MaybeRefOrGetter<NormalizedEvent<Inspector>>) =>
  computed<EventSection[]>(() => {
    const { payload } = toValue(event)
    const tables = [
      { title: 'Request', rows: requestRows(payload) },
      { title: 'Cookies', rows: cookieRows(payload) },
      { title: 'Response', rows: responseRows(payload) }
    ].filter(({ rows }) => rows.length)

    return [
      {
        id: 'time',
        label: 'Where the time went',
        component: InspectorTimeline,
        props: { rows: readSegments(payload), duration: toNumber(transactionOf(payload).duration) },
        place: 'top'
      },
      ...tables.map((props) => ({ id: props.title, label: props.title, component: InspectorRows, props, place: 'top' as const })),
      ...contextParts(payload).map((props) => ({ id: `context-${props.title}`, label: props.title, component: InspectorContext, props, place: 'top' as const }))
    ]
  })
