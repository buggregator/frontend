import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import type { PluginFile, PluginSample, PluginTry, PluginTryInput } from '../types'
import { PluginApiError, usePluginsApi } from './use-plugins-api'

type Options = {
  name: Ref<string>
  source: Ref<string>
  samples: Ref<PluginSample[]>
  // How long typing has to stop before the text runs.
  wait?: number
}

const inputOf = ({ id, input }: PluginSample): PluginTryInput => input ?? { event: id }
const isEmpty = (sample: PluginSample) => !Object.values(inputOf(sample)).join('').trim()

// A card of the request; of a port, every message of the bytes was read.
const isGood = ({ card, error, messages }: PluginTry) =>
  messages ? !error && messages.every((m) => !m.error) : !!card

type Outcome = { result: PluginTry } | { refused: string }

/**
 * A text of a plugin before it is saved: it runs on every sample while
 * it is typed, nothing is stored. Owns the outcomes and the save.
 */
export const usePluginDraft = ({ name, source, samples, wait = 400 }: Options) => {
  const api = usePluginsApi()

  const outcomes = ref<Record<string, Outcome>>({})
  const isTrying = ref(false)
  let run = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const tryAll = async () => {
    const mine = ++run
    clearTimeout(timer)
    const tried = samples.value.filter((sample) => !isEmpty(sample))
    if (!source.value.trim() || !tried.length) {
      outcomes.value = {}
      isTrying.value = false
      return
    }
    isTrying.value = true
    // One under a wrong name still runs: the name matters only for the save.
    const as = /^[a-z\d][a-z\d_-]{0,63}$/.test(name.value) ? name.value : 'plugin'
    const next = await Promise.all(
      tried.map(async (sample): Promise<[string, Outcome]> => {
        const { id } = sample
        try {
          return [id, { result: await api.tryOut(as, source.value, inputOf(sample)) }]
        } catch (e) {
          return [id, { refused: e instanceof Error ? e.message : 'The try-out did not work' }]
        }
      })
    )
    if (mine !== run) return
    outcomes.value = Object.fromEntries(next)
    isTrying.value = false
  }

  watch([source, () => JSON.stringify(samples.value.map((s) => [s.id, s.input]))], () => {
    run++
    isTrying.value = true
    clearTimeout(timer)
    timer = setTimeout(tryAll, wait)
  })
  onScopeDispose(() => {
    run++
    clearTimeout(timer)
  })

  const verdict = computed(() => {
    const all = Object.values(outcomes.value)
    const cards = all.filter((o) => 'result' in o && isGood(o.result)).length
    return { total: all.length, cards }
  })

  // ---- save ----------------------------------------------------------------
  const isSaving = ref(false)
  const saveError = ref('')
  // A plugin of this name is there: replacing it takes a second yes.
  const isNameTaken = ref(false)
  watch([name, source], () => {
    saveError.value = ''
    isNameTaken.value = false
  })

  const save = async (overwrite: boolean): Promise<PluginFile | null> => {
    if (isSaving.value) return null
    isSaving.value = true
    saveError.value = ''
    isNameTaken.value = false
    try {
      return await api.save(name.value, source.value, overwrite)
    } catch (e) {
      const isTaken = e instanceof PluginApiError && e.status === 409 && !overwrite && !/switched off/.test(e.message)
      if (isTaken) isNameTaken.value = true
      else saveError.value = e instanceof Error ? e.message : 'Not saved'
      return null
    } finally {
      isSaving.value = false
    }
  }

  return { outcomes, isTrying, verdict, tryAll, isSaving, saveError, isNameTaken, save }
}
