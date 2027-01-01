import { ref, shallowRef, watch, type Ref } from 'vue'
import { sortServers, useMcpApi, type McpServer } from '@/entities/mcp'
import { ApiError } from '@/shared/lib/api-request'
import { oneAtATime } from '@/shared/lib/one-at-a-time'

/** The servers of the project, those in trouble first. */
export const useMcpServers = (project: Ref<string | undefined>) => {
  const api = useMcpApi()

  // off, unsupported: as in useMcpRuns.
  const state = ref<'loading' | 'ready' | 'off' | 'unsupported' | 'error'>('loading')
  const error = ref('')
  const servers = shallowRef<McpServer[]>([])
  let seq = 0

  const read = async (id: number) => {
    const [status, list] = await Promise.all([api.status(), api.servers(project.value)])
    if (id !== seq) return
    servers.value = sortServers(list)
    state.value = status.enabled === false ? 'off' : 'ready'
    error.value = ''
  }
  const load = async () => {
    const id = ++seq
    state.value = 'loading'
    try {
      await read(id)
    } catch (e) {
      if (id !== seq) return
      error.value = e instanceof Error ? e.message : String(e)
      state.value = e instanceof ApiError && e.unsupported ? 'unsupported' : 'error'
    }
  }
  const refresh = oneAtATime(async () => {
    // The next notice tries again; what is on screen stays.
    await read(seq).catch(() => {})
  })

  watch(project, load, { immediate: true })

  return { state, error, servers, load, refresh }
}
