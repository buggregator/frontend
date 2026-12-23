import { ref, shallowRef, watch, type Ref } from 'vue'
import {
  buildRun,
  runRefOf,
  toolSpansOf,
  useGenAIApi,
  type GenAICallDetail,
  type Run
} from '@/entities/genai'
import { useSentryRequests } from '@/entities/sentry/lib'

// A conversation may span many traces: tools are read of the first ones.
const MAX_TRACES = 10
const RUN_LIMIT = 500

// The open call with its conversation, and the run it belongs to.
export const useCallDetail = (callId: Ref<string>) => {
  const api = useGenAIApi()
  const { getTraceDetail } = useSentryRequests()

  const state = ref<'loading' | 'ready' | 'error'>('loading')
  const error = ref('')
  const detail = shallowRef<GenAICallDetail | null>(null)
  // null: the call belongs to no run, or it is not loaded yet.
  const run = shallowRef<Run | null>(null)
  let seq = 0

  // A trace that is not on this server, or without tool spans: no tools.
  const toolsOf = async (traceId: string) => {
    try {
      return toolSpansOf(await getTraceDetail(traceId))
    } catch {
      return []
    }
  }

  const loadRun = async (call: GenAICallDetail): Promise<Run | null> => {
    const ref = runRefOf(call)
    if (!ref) return null
    const only = ref.kind === 'trace' ? { trace_id: ref.id } : { conversation_id: ref.id }
    try {
      const { rows } = await api.list({ window: 'all', ...only }, { limit: RUN_LIMIT })
      const traces = [...new Set(rows.map((c) => c.trace_id).filter(Boolean))].slice(0, MAX_TRACES)
      const tools = await Promise.all(traces.map(toolsOf))
      return buildRun(rows, tools.flat())
    } catch {
      return null
    }
  }

  const reload = async () => {
    const id = ++seq
    if (!callId.value) {
      detail.value = null
      run.value = null
      return
    }
    state.value = 'loading'
    try {
      const call = await api.detail(callId.value)
      if (id !== seq) return
      detail.value = call
      state.value = 'ready'
      // Stays on screen while going through the calls of one run.
      if (!run.value?.calls.some((c) => c.id === call.id)) run.value = null
      const next = await loadRun(call)
      if (id === seq) run.value = next
    } catch (e) {
      if (id !== seq) return
      detail.value = null
      run.value = null
      error.value = e instanceof Error ? e.message : String(e)
      state.value = 'error'
    }
  }

  watch(callId, reload, { immediate: true })

  return { state, error, detail, run, reload }
}
