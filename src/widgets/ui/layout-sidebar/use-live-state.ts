import { computed, reactive } from 'vue'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { useConnectionStore, useEventsStore } from '@/shared/stores'

export type LiveState = 'live' | 'paused' | 'reconnecting' | 'lost'

// Whether new events reach the page (#11898). The connection comes first: a
// pause shows again when it is back.
export const useLiveState = () => {
  const connection = useConnectionStore()
  const events = useEventsStore()
  // A self-update restarts the server: that drop is expected.
  const update = useServerUpdateStore()

  const state = computed<LiveState>(() => {
    if (connection.isConnectedWS) return events.isPaused ? 'paused' : 'live'
    return connection.isLostWS && update.phase !== 'restarting' ? 'lost' : 'reconnecting'
  })
  const label = computed(
    () =>
      ({
        live: 'Live',
        paused: 'Paused',
        reconnecting: connection.wasConnected ? 'Reconnecting' : 'Connecting',
        lost: 'Disconnected'
      })[state.value]
  )
  // What the control says when there is room for more than the label.
  const text = computed(() => {
    if (state.value === 'live') return 'Live. Click to pause (P)'
    if (state.value === 'paused') return `Paused, ${events.newWhilePaused} new. Click to resume (P)`
    if (update.phase === 'restarting') return 'Reconnecting: the server is restarting'
    return state.value === 'lost' ? 'Disconnected. Trying again by itself' : `${label.value}…`
  })
  const isUp = computed(() => connection.isConnectedWS)

  return reactive({ state, label, text, isUp, isLive: computed(() => state.value === 'live') })
}
