import { ref, shallowRef, watch, type Ref } from 'vue'
import { ApiError } from '@/shared/lib/api-request'
import { oneAtATime } from '@/shared/lib/one-at-a-time'

/** One thing read by its id, and read again by `refresh`; «» is nothing open. */
export const useOpened = <T>(id: Ref<string>, ask: (id: string) => Promise<T>) => {
  const state = ref<'none' | 'loading' | 'ready' | 'error'>('none')
  const error = ref('')
  // Gone from the server: nothing to try again.
  const isDeleted = ref(false)
  const detail = shallowRef<T | null>(null)
  // Told while it was loading: the answer may be older.
  let isStale = false

  // An answer for what is no longer open is dropped.
  const read = async (wanted: string, isQuiet: boolean) => {
    try {
      const answer = await ask(wanted)
      if (id.value !== wanted) return
      detail.value = answer
      state.value = 'ready'
    } catch (e) {
      if (id.value !== wanted) return
      isDeleted.value = e instanceof ApiError && e.status === 404
      // What is on screen stays when only a refresh failed.
      if (isQuiet && !isDeleted.value) return
      detail.value = null
      error.value = e instanceof Error ? e.message : String(e)
      state.value = 'error'
    }
  }

  const load = async () => {
    detail.value = null
    isDeleted.value = false
    error.value = ''
    state.value = id.value ? 'loading' : 'none'
    isStale = false
    if (!id.value) return
    await read(id.value, false)
    if (isStale) refresh()
  }
  const refresh = oneAtATime(async () => {
    if (state.value === 'loading') isStale = true
    else if (id.value) await read(id.value, true)
  })

  watch(id, load, { immediate: true })

  return { state, error, isDeleted, detail, load, refresh }
}
