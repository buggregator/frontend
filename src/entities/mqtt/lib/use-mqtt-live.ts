import type { PublicationContext } from 'centrifuge'
import { onScopeDispose, watch } from 'vue'
import { guardHandler, useCentrifuge } from '@/shared/lib/io'
import { onLiveNotice } from '@/shared/lib/live-notice'
import { useEventsStore } from '@/shared/stores'
import type { MqttClient, MqttStatusNotice, MqttTick, MqttTopic } from '../types'

const MORE_MS = 2000

type Handlers = {
  // Clients something happened to; at most two times a second.
  clients?: (clients: MqttClient[]) => void
  // Topics something came to, as often.
  topics?: (topics: MqttTopic[]) => void
  status: (status: MqttStatusNotice) => void
  // Read all again: cleared, more changed than a tick holds, the connection was
  // down, or the app was paused.
  changed: () => void
  // The project on screen; undefined: all of them.
  project: () => string | undefined
}

/** The live notices of MQTT. While the app is paused only the state of the broker is told. Stops with the component. */
export const useMqttLive = ({ clients, topics, status, changed, project }: Handlers) => {
  const { centrifuge } = useCentrifuge()
  const store = useEventsStore()

  onLiveNotice(['mqtt.changed'], changed, project)
  // Ticks of a pause ask for one reading after it.
  let missed = false
  watch(() => store.isPaused, (isPaused) => {
    if (isPaused || !missed) return
    missed = false
    changed()
  })
  let more: ReturnType<typeof setTimeout> | undefined
  const readMore = () => {
    more ??= setTimeout(() => {
      more = undefined
      if (!store.isPaused) changed()
    }, MORE_MS)
  }

  const onPublication = guardHandler('publication', (ctx: PublicationContext) => {
    const { event, data } = ctx.data ?? {}
    if (event === 'mqtt.status') return status(data)
    if (event !== 'mqtt.tick') return
    if (store.isPaused) {
      missed = true
      return
    }
    const tick = data as MqttTick
    const only = project()
    const here = tick.clients.filter((c) => !only || c.project === only)
    if (here.length) clients?.(here)
    // A topic does not say its project: the channel does.
    const isHere = !only || !ctx.channel || ctx.channel === `events.project.${only}`
    if (isHere && tick.topics.length) topics?.(tick.topics)
    if (tick.more) readMore()
  })

  centrifuge.on('publication', onPublication)
  onScopeDispose(() => {
    centrifuge.removeListener('publication', onPublication)
    clearTimeout(more)
  })
}
