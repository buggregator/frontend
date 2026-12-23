import { computed, ref } from 'vue'
import { ApiError, useApiRequest } from '@/shared/lib/api-request'
import { REST_API_URL } from '@/shared/lib/io'
import type { HttpDump, HttpReplayResult } from '../../types'
import { bodyLost, replayDraft, replayInput, validateReplay } from './replay-draft'

/** The replay of one captured request: the form's draft, the send, the answer. */
export const useHttpReplay = (uuid: string, payload: HttpDump) => {
  const request = useApiRequest()

  const draft = ref(replayDraft(payload))
  const errors = ref<Record<string, string>>({})
  const error = ref('')
  const sending = ref(false)
  const result = ref<HttpReplayResult | null>(null)

  const targetHost = computed(() => {
    try {
      return new URL(draft.value.url.trim()).host
    } catch {
      return ''
    }
  })

  // An answer to a send made before a reset belongs to the old form.
  let round = 0

  const reset = () => {
    round++
    sending.value = false
    draft.value = replayDraft(payload)
    errors.value = {}
    error.value = ''
    result.value = null
  }

  const failed = (e: unknown) => {
    if (e instanceof ApiError && e.status === 422) errors.value = e.fields
    if (e instanceof ApiError && e.status === 403) {
      error.value = 'Replay is turned off on this server (http_replay: off in buggregator.yaml).'
    } else if (!Object.keys(errors.value).length) {
      error.value = e instanceof Error ? e.message : 'Request failed'
    }
  }

  const send = async (): Promise<boolean> => {
    if (sending.value) return false
    error.value = ''
    result.value = null
    errors.value = validateReplay(draft.value, payload)
    if (Object.keys(errors.value).length) return false
    sending.value = true
    const mine = round
    try {
      const url = `${REST_API_URL}/api/http-dump/${encodeURIComponent(uuid)}/replay`
      const answer = await request<HttpReplayResult>(url, 'POST', replayInput(draft.value, payload))
      if (mine === round) result.value = answer
      return true
    } catch (e) {
      if (mine === round) failed(e)
      return false
    } finally {
      if (mine === round) sending.value = false
    }
  }

  return { draft, errors, error, sending, result, targetHost, lost: bodyLost(payload), reset, send }
}
