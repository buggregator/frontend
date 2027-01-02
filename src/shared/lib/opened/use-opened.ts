import { ref, shallowRef, watch, type Ref } from 'vue'
import { ApiError } from '../api-request'
import { oneAtATime } from '../one-at-a-time'

type Options<T> = {
  // What is open already is the thing of this id: it stays, and is read again.
  isSame?: (detail: T, id: string) => boolean
}

/** One thing read by its id, and read again by `refresh`; «» is nothing open. */
export const useOpened = <T>(id: Ref<string>, ask: (id: string) => Promise<T>, { isSame }: Options<T> = {}) => {
  const state = ref<'none' | 'loading' | 'ready' | 'error'>('none')
  const error = ref('')
  // Gone from the server: nothing to try again.
  const isDeleted = ref(false)
  const detail = shallowRef<T | null>(null)
  // Told while it was loading: the answer may be older.
  let isStale = false
  // Readings by the order they were asked in: an older answer never lands over a newer one.
  let asked = 0
  let landed = 0

  // An answer for what is no longer open is dropped.
  const read = async (wanted: string, isQuiet: boolean) => {
    const turn = ++asked
    const isLate = () => id.value !== wanted || turn < landed
    try {
      const answer = await ask(wanted)
      if (isLate()) return
      landed = turn
      detail.value = answer
      state.value = 'ready'
    } catch (e) {
      if (isLate()) return
      const isGone = e instanceof ApiError && e.status === 404
      // What is on screen stays when only a refresh failed.
      if (isQuiet && !isGone) return
      landed = turn
      isDeleted.value = isGone
      detail.value = null
      error.value = e instanceof Error ? e.message : String(e)
      state.value = 'error'
    }
  }

  const load = async () => {
    const wanted = id.value
    if (wanted && detail.value && isSame?.(detail.value, wanted)) return refresh()
    detail.value = null
    isDeleted.value = false
    error.value = ''
    state.value = wanted ? 'loading' : 'none'
    isStale = false
    if (!wanted) return
    await read(wanted, false)
    if (isStale && id.value === wanted) refresh()
  }
  const refresh = oneAtATime(async () => {
    if (state.value === 'loading') isStale = true
    else if (id.value) await read(id.value, true)
  })

  watch(id, load, { immediate: true })

  return { state, error, isDeleted, detail, load, refresh }
}
