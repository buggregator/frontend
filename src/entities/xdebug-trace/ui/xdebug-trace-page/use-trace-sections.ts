import { computed, onMounted, ref } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import type { EventSection } from '@/shared/ui'
import { useTraceSearch } from '../../lib/use-trace-search'
import { useTraceTree } from '../../lib/use-trace-tree'
import { useXdebugTraceRequests } from '../../lib/use-xdebug-trace-requests'
import type { XdebugTrace, XdebugTraceSummary } from '../../types'
import TracePageTop from './trace-page-top.vue'
import TracePageTree from './trace-page-tree.vue'

// The parts of a function trace. The open calls and the search live here, so
// they stay when the tab changes.
export const useTraceSections = (event: () => NormalizedEvent<XdebugTrace>) => {
  const requests = useXdebugTraceRequests()
  const find = (q: string, from?: number) => requests.search(event().id, q, from)
  const tree = useTraceTree((query) => requests.getTree(event().id, query))
  const search = useTraceSearch(find)

  // The event page's payload carries the summary; ask the server only without it.
  const summary = ref<XdebugTraceSummary | null>(event().payload.summary ?? null)
  const error = ref('')
  const loadSummary = async () => {
    error.value = ''
    try {
      summary.value = (await requests.getSummary(event().id)).summary
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e)
    }
  }

  onMounted(() => {
    tree.loadRoot()
    if (!summary.value) loadSummary()
  })

  const sections = computed<EventSection[]>(() => [
    {
      id: 'tree',
      label: 'Call tree',
      component: TracePageTree,
      props: { tree, search, find, summary: summary.value, duration: event().payload.duration },
      place: 'main'
    },
    {
      id: 'top',
      label: 'Slowest and most called',
      component: TracePageTop,
      props: { summary: summary.value, error: error.value, retry: loadSummary },
      place: 'main'
    }
  ])

  return { sections, summary }
}
