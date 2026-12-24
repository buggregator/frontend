import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import type { Profiler } from '../../types'
import { CallGraph } from '../call-graph'
import { FlameGraph } from '../flame-graph'
import { TopFunctions } from '../top-functions'

const PARTS = [
  { id: 'call-graph', label: 'Call graph', component: CallGraph },
  { id: 'flamechart', label: 'Flame', component: FlameGraph },
  { id: 'top-functions', label: 'Top functions', component: TopFunctions }
]

// Three views of one profile, for any page that shows one. Lazy: each draws a
// large graph and asks the server for it.
export const useProfilerSections = (event: MaybeRefOrGetter<NormalizedEvent<Profiler>>) =>
  computed<EventSection[]>(() =>
    PARTS.map((part) => ({ ...part, props: { id: toValue(event).id }, place: 'main', lazy: true }))
  )
