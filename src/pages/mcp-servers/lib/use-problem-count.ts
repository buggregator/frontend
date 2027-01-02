import { computed, shallowRef, watch, type Ref } from 'vue'
import { useMcpApi, useMcpLive } from '@/entities/mcp'
import { oneAtATime } from '@/shared/lib/one-at-a-time'

// The server works it out from all calls it keeps: not with every one of them.
const PAUSE_MS = 5000

// From one page of the section to the next the number stays.
const known = shallowRef<{ project?: string; count: number }>({ count: 0 })

/** Of the problems a person has not hidden; 0 also while nobody knows. */
export const useProblemCount = (project: Ref<string | undefined>) => {
  const api = useMcpApi()

  const read = oneAtATime(async () => {
    const asked = project.value
    const count = await api.problems(asked).then(
      ({ data }) => (data ?? []).filter(({ muted }) => !muted).length,
      // An older server, or a broken one: the page itself says so.
      () => null
    )
    if (count !== null && asked === project.value) known.value = { project: asked, count }
  })
  watch(project, read, { immediate: true })
  useMcpLive({ changed: read, project: () => project.value, also: ['mcp.server'], pause: PAUSE_MS })

  return computed(() => (known.value.project === project.value ? known.value.count : 0))
}
