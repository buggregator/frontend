import { computed, ref, shallowRef, watch, type Ref } from 'vue'
import { useMcpApi, type McpFinding, type McpFindings } from '@/entities/mcp'
import { ApiError } from '@/shared/lib/api-request'
import { oneAtATime } from '@/shared/lib/one-at-a-time'
import { rememberProblems } from './use-problem-count'

const NOTHING: McpFindings = { data: [], meta: { calls: 0, truncated: false, left_out: 0 } }

/** What is wrong in the project, and hiding what a person does not want to see. */
export const useMcpProblems = (project: Ref<string | undefined>) => {
  const api = useMcpApi()

  // empty: no call ever came. off, unsupported: as in useMcpRuns.
  const state = ref<'loading' | 'ready' | 'empty' | 'off' | 'unsupported' | 'error'>('loading')
  const error = ref('')
  const answer = shallowRef(NOTHING)
  // On their way to be hidden, or back.
  const busy = ref(new Set<string>())
  let seq = 0
  // Readings by the order they were asked in: an older answer never lands over
  // a newer one, nor over what was hidden meanwhile.
  let asked = 0
  let landed = 0

  const read = async (id: number) => {
    const turn = ++asked
    const status = await api.status()
    const found = status.enabled === false ? NOTHING : await api.problems(project.value)
    if (id !== seq || turn < landed) return
    landed = turn
    answer.value = { data: found.data ?? [], meta: found.meta ?? NOTHING.meta }
    const wasCalled = !!status.last_call_at || !!status.person_calls
    state.value = status.enabled === false ? 'off' : answer.value.data.length || wasCalled ? 'ready' : 'empty'
    error.value = ''
  }
  const load = async () => {
    const id = ++seq
    state.value = 'loading'
    answer.value = NOTHING
    try {
      await read(id)
    } catch (e) {
      // A refresh brought the list meanwhile.
      if (id !== seq || state.value !== 'loading') return
      error.value = e instanceof Error ? e.message : String(e)
      state.value = e instanceof ApiError && e.unsupported ? 'unsupported' : 'error'
    }
  }
  const refresh = oneAtATime(async () => {
    // The next notice tries again; what is on screen stays.
    await read(seq).catch(() => {})
  })

  /** Throws when the server did not take it: then nothing has changed. */
  const mute = async (key: string, muted: boolean) => {
    if (busy.value.has(key)) return
    const id = seq
    busy.value = new Set([...busy.value, key])
    try {
      await api.mute(key, muted)
      if (id !== seq) return
      // What was asked before this does not know of it.
      landed = ++asked
      const data = answer.value.data.map((one) => (one.key === key ? { ...one, muted } : one))
      answer.value = { ...answer.value, data }
      refresh()
    } finally {
      busy.value = new Set([...busy.value].filter((one) => one !== key))
    }
  }

  const shown = computed(() => answer.value.data.filter((one) => !one.muted))
  const only = (isSure: boolean) => shown.value.filter(({ sure }) => sure === isSure)

  const count = computed(() => shown.value.length)

  watch(project, load, { immediate: true })
  watch([state, count], () => {
    if (state.value === 'ready' || state.value === 'empty') rememberProblems(project.value, count.value)
  })

  return {
    state, error, busy,
    sure: computed(() => only(true)),
    guesses: computed(() => only(false)),
    hidden: computed(() => answer.value.data.filter((one: McpFinding) => one.muted)),
    count,
    meta: computed(() => answer.value.meta),
    load, refresh, mute
  }
}
