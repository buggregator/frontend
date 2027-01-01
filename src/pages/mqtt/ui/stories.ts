import { onUnmounted, ref } from 'vue'
import type { LocationQueryRaw } from 'vue-router'
import { mqttClientsMock, mqttDetailMock, mqttPacketMock, mqttStatusMock, mqttTalkMock } from '@/entities/mqtt/mocks'
import type { MqttClient, MqttStatus } from '@/entities/mqtt/types'
import { provideAddress } from '@/shared/lib/testing/story-address'

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

type Answers = {
  status?: MqttStatus
  clients?: MqttClient[]
  // What is open: as in the address.
  query?: LocationQueryRaw
  // The server fails.
  failed?: boolean
}

/** For the stories of the MQTT pages: the answers of /api/mqtt. */
export const withMqttServer = ({ status = mqttStatusMock, clients = mqttClientsMock, query = {}, failed }: Answers = {}) => () => ({
  setup() {
    const isReady = ref(false)
    provideAddress(query).then(() => (isReady.value = true))
    const originalFetch = window.fetch
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input).split('/api/mqtt/')[1]?.replace(/\?.*/, '')
      if (!path) return originalFetch(input, init)
      if (failed) return json({ message: 'database is locked' }, 500)
      const [what, id, part] = path.split('/')
      if (what === 'status') return json(status)
      if (what === 'packets') return json(mqttPacketMock(Number(id)))
      if (part) return json({ data: id === '1' ? mqttTalkMock : [], meta: {} })
      return json(id ? mqttDetailMock(Number(id)) : { data: clients, meta: {} })
    }) as typeof window.fetch
    onUnmounted(() => {
      window.fetch = originalFetch
    })
    return { isReady }
  },
  template: '<story v-if="isReady" />'
})
