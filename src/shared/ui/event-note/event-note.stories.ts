import type { Meta, StoryObj } from '@storybook/vue3-vite'
import EventNote from './event-note.vue'

export default {
  title: 'Shared/EventNote',
  component: EventNote,
  render: (args) => ({
    components: { EventNote },
    setup: () => ({ args }),
    template: '<EventNote v-bind="args"><b>The real API was not asked.</b> A proxy rule answered.</EventNote>'
  })
} as Meta<typeof EventNote>

export const Default: StoryObj<typeof EventNote> = { args: { icon: 'filter' } }
export const Warning: StoryObj<typeof EventNote> = { args: { icon: 'alert', tone: 'warn' } }
export const Failed: StoryObj<typeof EventNote> = { args: { icon: 'blocked', tone: 'err' } }
