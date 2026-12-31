import { ref, shallowRef, watch, type Ref } from 'vue'
import { useMcpApi, type McpCall } from '@/entities/mcp'

const LIMIT = 50
const newestFirst = (calls: McpCall[]) =>
  calls.sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))

/** Greetings, lists and subscriptions: read only once somebody opens them. */
export const useServiceCalls = (server: Ref<string>, project: Ref<string | undefined>) => {
  const api = useMcpApi()

  const isOpen = ref(false)
  const state = ref<'loading' | 'ready' | 'error'>('loading')
  const calls = shallowRef<McpCall[]>([])
  const next = ref('')
  let seq = 0
  // Came live during a reading, for its answer may be older.
  let late: McpCall[] = []
  let newest: Promise<void> | undefined
  // Another list: what was asked of the one before is dropped.
  let list = 0

  const read = async (before = '') => {
    const id = ++seq
    late = []
    try {
      const page = await api.calls({ service: 1, server: server.value, project: project.value, limit: LIMIT, before })
      if (id !== seq) return
      const known = new Set(late.map((call) => call.id))
      const answer = page.data.filter((call) => !known.has(call.id))
      calls.value = newestFirst([...(before ? calls.value : late), ...answer])
      next.value = page.next
      state.value = 'ready'
    } catch {
      if (id === seq && !calls.value.length) state.value = 'error'
    }
  }
  const load = () => {
    list += 1
    if (!isOpen.value) return
    calls.value = []
    state.value = 'loading'
    return (newest = read())
  }
  // The newest again; older ones that were loaded come back by «Show more».
  const refresh = () => (isOpen.value ? (newest = read()) : undefined)
  // After the newest are there: they move the end of the list.
  const loadMore = async () => {
    const asked = list
    let waited: typeof newest
    do {
      waited = newest
      await waited
    } while (waited !== newest)
    if (asked === list && next.value) await read(next.value)
  }
  const put = (call: McpCall) => {
    if (!isOpen.value || !call.service || (server.value && call.server.name !== server.value)) return
    late = [call, ...late.filter(({ id }) => id !== call.id)]
    calls.value = newestFirst([call, ...calls.value.filter(({ id }) => id !== call.id)])
  }

  watch([isOpen, server, project], load)

  return { isOpen, state, calls, next, load, refresh, put, loadMore }
}
