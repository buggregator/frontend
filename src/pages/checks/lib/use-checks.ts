import { computed, ref, watch } from 'vue'
import { ApiError } from '@/shared/lib/api-request'
import { onLiveNotice } from '@/shared/lib/live-notice'
import { useEventsStore } from '@/shared/stores'
import type { Check, CheckKey } from '../types'
import { checkId } from './check-groups'
import { useRunsApi } from './runs-api'

export type ChecksState = 'loading' | 'ready' | 'error' | 'unsupported'

// A stored run, and what takes cards away: then `stored` of a run changes.
const NOTICES = ['plugin.run', 'event.deleted', 'events.cleared']

/** The checks of the project on screen with their last runs; new runs come by themselves. */
export const useChecks = () => {
  const api = useRunsApi()
  const store = useEventsStore()
  const checks = ref<Check[]>([])
  const state = ref<ChecksState>('loading')
  // Of every answer, for what else has to be asked again.
  const version = ref(0)
  const project = computed(() => store.activeProjectKey)

  // Only the newest answer counts.
  let asked = 0
  const refresh = async () => {
    const mine = ++asked
    try {
      const next = await api.checks(project.value)
      if (mine !== asked) return
      checks.value = next
      state.value = 'ready'
      version.value++
    } catch (e) {
      if (mine !== asked) return
      if (e instanceof ApiError && e.unsupported) state.value = 'unsupported'
      // A list on screen stays through one lost answer.
      else if (state.value !== 'ready') state.value = 'error'
    }
  }
  const load = () => {
    checks.value = []
    state.value = 'loading'
    return refresh()
  }
  watch(project, load, { immediate: true })
  onLiveNotice(NOTICES, refresh, () => project.value)

  const remove = async (check: CheckKey) => {
    await api.remove(check)
    asked++
    checks.value = checks.value.filter((c) => checkId(c) !== checkId(check))
    // An answer that was on its way is dropped: ask anew.
    refresh()
  }

  return { checks, state, version, load, remove }
}
