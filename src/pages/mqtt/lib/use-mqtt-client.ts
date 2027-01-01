import { useThrottleFn } from '@vueuse/core'
import { computed, shallowRef, watch, type Ref } from 'vue'
import { fresher, useMqttApi, type MqttClient, type MqttClientDetail } from '@/entities/mqtt'
import { ApiError } from '@/shared/lib/api-request'
import { useOpened } from '@/shared/lib/opened'

/**
 * The open client. A clearing gives a connected client another id: it is found
 * again by its name, and `onMoved` tells the new one.
 */
export const useMqttClient = (id: Ref<string>, onMoved: (id: string, before: string) => void) => {
  const api = useMqttApi()
  // Who an id was.
  const names = new Map<string, MqttClient>()
  const remember = (client: MqttClient) => names.set(String(client.id), client)

  const ask = async (wanted: string): Promise<MqttClientDetail> => {
    try {
      return await api.client(wanted)
    } catch (e) {
      const was = names.get(wanted)
      if (!was || !(e instanceof ApiError) || e.status !== 404) throw e
      const now = await api.clientByName(was.name, was.project)
      if (!now) throw e
      return api.client(now.id)
    }
  }
  const opened = useOpened(id, ask, { isSame: (detail, wanted) => String(detail.client.id) === wanted })
  const { detail } = opened

  watch(detail, () => {
    if (!detail.value) return
    const { client } = detail.value
    remember(client)
    if (String(client.id) !== id.value) onMoved(String(client.id), id.value)
  })

  // A tick knows the client, not the rest of the detail.
  const latest = shallowRef<MqttClient | null>(null)
  const shown = computed<MqttClientDetail | null>(() => {
    const now = detail.value
    return now && latest.value?.id === now.client.id ? { ...now, client: fresher(now.client, latest.value) } : now
  })
  const refreshSoon = useThrottleFn(() => opened.refresh(), 1000, true, true)
  /** True when the open client is among them. */
  const put = (clients: MqttClient[]) => {
    clients.forEach(remember)
    const mine = clients.find((c) => String(c.id) === id.value)
    if (!mine) return false
    latest.value = mine
    refreshSoon()
    return true
  }

  return { ...opened, detail: shown, put, remember }
}
