import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { onMounted } from 'vue'
import { ALL_EVENT_TYPES } from '@/shared/constants'
import { useEventsStore } from '@/shared/stores'
import EventStream from './event-stream.vue'
import { mailEvent, streamEvents, streamTraces } from './stream-mocks'
import StreamSwitches from './stream-switches.vue'

export default {
  title: 'Widgets/EventStream',
  component: EventStream,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof EventStream>

// There is no server here: the traces of the groups come from the mocks.
const answerTraces = () => {
  const real = window.fetch
  window.fetch = async (input, init) =>
    String(input).includes('/api/traces?')
      ? new Response(JSON.stringify({ data: streamTraces, meta: {} }))
      : real(input, init)
}

const stream = (width: string, props = {}, after: (store: ReturnType<typeof useEventsStore>) => void = () => {}): StoryObj<typeof EventStream> => ({
  render: () => ({
    components: { EventStream, StreamSwitches },
    setup: () => {
      answerTraces()
      const store = useEventsStore()
      store.resume()
      store.initializeEvents(streamEvents())
      store.setListState('ready')
      onMounted(() => after(store))
      return { width, props: { type: ALL_EVENT_TYPES, ...props } }
    },
    template: `
      <div :style="{ width, height: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--page)' }">
        <div style="flex: 1; min-height: 0"><EventStream v-bind="props" /></div>
        <div style="padding: 6px 14px; font-size: 12px"><StreamSwitches /></div>
      </div>`
  })
})

/** Beside the desk. */
export const Narrow = stream('400px')
/** The list alone. */
export const Wide = stream('100%')
/** The page of one type: a row per event, each names its request. */
export const OneType = stream('400px', { type: 'smtp', title: 'SMTP' })
/** The person reads further down, new events wait over the list. */
export const NewEvents = stream('400px', {}, (store) => {
  setTimeout(() => {
    const list = document.querySelector('.event-stream__scroll')
    if (list) list.scrollTop = 40
    setTimeout(() => store.addList([mailEvent(601, undefined, 'One more mail'), mailEvent(602, 'import', 'Import done')]), 100)
  }, 100)
})
export const Paused = stream('400px', {}, (store) => {
  store.pause()
  store.addList([mailEvent(601, undefined, 'One more mail')])
})
