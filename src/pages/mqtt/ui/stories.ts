import { onUnmounted, ref } from 'vue'
import type { LocationQueryRaw } from 'vue-router'
import { provideAddress } from '@/shared/lib/testing/story-address'
import { mqttAnswer, type Answers } from './answers'

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))

type Story = Omit<Answers, 'over'> & {
  // What is open: as in the address.
  query?: LocationQueryRaw
  // The server fails.
  failed?: boolean
}

/** For the stories of the MQTT pages: the answers of /api/mqtt. */
export const withMqttServer = ({ query = {}, failed, ...answers }: Story = {}) => () => ({
  setup() {
    const isReady = ref(false)
    provideAddress(query).then(() => (isReady.value = true))
    const originalFetch = window.fetch
    const answer = mqttAnswer(answers)
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), window.location.origin)
      const [, path] = url.pathname.split('/api/mqtt/')
      if (!path) return originalFetch(input, init)
      return failed ? json({ message: 'database is locked' }, 500) : json(answer(path, url))
    }) as typeof window.fetch
    onUnmounted(() => {
      window.fetch = originalFetch
    })
    return { isReady }
  },
  template: '<story v-if="isReady" />'
})
