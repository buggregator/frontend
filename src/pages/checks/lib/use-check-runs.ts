import { computed, ref, watch, type Ref } from 'vue'
import type { Check, Run } from '../types'
import { useRunsApi } from './runs-api'

/**
 * The runs of one check, newest first. The newest 30 come with the check; more
 * of them are asked for when `wanted` is over that.
 */
export const useCheckRuns = (check: Ref<Check>, wanted: Ref<number>, version: Ref<number>) => {
  const api = useRunsApi()
  const more = ref<Run[]>([])
  const error = ref('')

  const isEnough = computed(() => {
    const { last, runs } = check.value
    return last.length >= Math.min(wanted.value, runs)
  })

  let asked = 0
  const ask = async () => {
    const mine = ++asked
    if (isEnough.value) return
    try {
      const next = await api.runs(check.value, wanted.value)
      if (mine !== asked) return
      more.value = next
      error.value = ''
    } catch (e) {
      if (mine === asked) error.value = e instanceof Error ? e.message : 'Request failed'
    }
  }
  watch([wanted, version], ask, { immediate: true })

  // A newer list of the check goes before runs that were asked earlier.
  const runs = computed(() => {
    const { last } = check.value
    if (isEnough.value || more.value.length <= last.length) return last
    const known = new Set(last.map((run) => run.event))
    return [...last, ...more.value.filter((run) => !known.has(run.event))]
  })

  return { runs, error, retry: ask }
}
