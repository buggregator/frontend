import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useEventsStore } from '../../stores'
import PauseButton from './pause-button.vue'

export default {
  title: 'Shared/PauseButton',
  component: PauseButton
} as Meta<typeof PauseButton>

export const Paused: StoryObj<typeof PauseButton> = {
  render: () => ({
    components: { PauseButton },
    setup() {
      const store = useEventsStore()
      store.pause()
      store.noteStored(undefined)
    },
    template: '<PauseButton />'
  })
}
