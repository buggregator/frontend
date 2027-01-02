import { onScopeDispose, ref, shallowRef } from 'vue'
import { useMqttApi, type MqttStatus, type MqttStatusNotice } from '@/entities/mqtt'
import { ApiError } from '@/shared/lib/api-request'
import { oneAtATime } from '@/shared/lib/one-at-a-time'

// The server looks for the broker when it is asked, at most this often.
const EVERY_MS = 5000

/** How MQTT is set up and whether the broker answers, asked again while somebody looks at the page. */
export const useMqttStatus = () => {
  const api = useMqttApi()

  const status = shallowRef<MqttStatus | null>(null)
  const error = ref('')
  // The module is off, or the server is older than it.
  const isUnsupported = ref(false)
  // What came live: a reading on its way may not know of it yet.
  let notice: MqttStatusNotice | null = null

  const read = oneAtATime(async () => {
    notice = null
    try {
      const answer = await api.status()
      status.value = { ...answer, ...(notice ?? {}) }
      error.value = ''
      isUnsupported.value = false
    } catch (e) {
      // What is known stays: the next reading tries again. But not when the
      // server came back without the module.
      error.value = e instanceof Error ? e.message : String(e)
      isUnsupported.value = e instanceof ApiError && e.unsupported
      if (isUnsupported.value) status.value = null
    }
  })
  const put = (now: MqttStatusNotice) => {
    notice = { upstream: now.upstream, listening: now.listening }
    if (status.value) status.value = { ...status.value, ...notice }
  }

  read()
  const timer = setInterval(() => {
    if (document.visibilityState === 'visible' && !isUnsupported.value) read()
  }, EVERY_MS)
  onScopeDispose(() => clearInterval(timer))

  return { status, error, isUnsupported, read, put }
}
