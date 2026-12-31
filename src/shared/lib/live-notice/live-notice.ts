import type { PublicationContext } from 'centrifuge'
import { onScopeDispose, watch } from 'vue'
import { useEventsStore } from '../../stores'
import { guardHandler, useCentrifuge } from '../io'

const DELAY_MS = 1000
const CHANNEL = 'events.project.'

// Calls back after the server said one of `names`, at most once a second: many
// come at once, and a notice only says that there is something to ask for. Also
// after every new connection: notices sent while it was down are lost. While
// the app is paused one call waits for the resume. Stops with the component.
export const onLiveNotice = (
  names: string[],
  callback: () => void,
  // The project on screen; undefined: all of them.
  project: () => string | undefined = () => undefined
) => {
  const { centrifuge } = useCentrifuge()
  const store = useEventsStore()
  let timer: ReturnType<typeof setTimeout> | undefined
  let missed = false

  const schedule = () => {
    timer ??= setTimeout(() => {
      timer = undefined
      if (store.isPaused) missed = true
      else callback()
    }, DELAY_MS)
  }
  watch(
    () => store.isPaused,
    () => {
      if (store.isPaused || !missed) return
      missed = false
      callback()
    }
  )

  const onPublication = guardHandler('publication', (ctx: PublicationContext) => {
    if (!names.includes(ctx.data?.event)) return
    const only = project()
    // A clear names its project by the channel alone.
    const from = ctx.data.data?.project ?? ctx.channel?.replace(CHANNEL, '')
    if (only && from !== only) return
    schedule()
  })
  const onConnected = guardHandler('connected', schedule)

  centrifuge.on('publication', onPublication)
  centrifuge.on('connected', onConnected)
  onScopeDispose(() => {
    centrifuge.removeListener('publication', onPublication)
    centrifuge.removeListener('connected', onConnected)
    clearTimeout(timer)
  })
}
