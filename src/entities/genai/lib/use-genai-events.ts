import type { PublicationContext } from 'centrifuge'
import { onScopeDispose } from 'vue'
import { guardHandler, useCentrifuge } from '@/shared/lib/io'

const DELAY_MS = 1000

// Calls back after the server stored calls to models («genai.stored»), at most
// once a second: an agent makes several calls a second, and the notice names
// only the project. Stops with the component.
export const onGenAIStored = (
  callback: () => void,
  // The project on screen; undefined: all of them.
  project: () => string | undefined = () => undefined
) => {
  const { centrifuge } = useCentrifuge()
  let timer: ReturnType<typeof setTimeout> | undefined

  const onPublication = guardHandler('publication', (ctx: PublicationContext) => {
    if (ctx.data?.event !== 'genai.stored') return
    const only = project()
    if (only && ctx.data.data?.project !== only) return
    timer ??= setTimeout(() => {
      timer = undefined
      callback()
    }, DELAY_MS)
  })

  centrifuge.on('publication', onPublication)
  onScopeDispose(() => {
    centrifuge.removeListener('publication', onPublication)
    clearTimeout(timer)
  })
}
