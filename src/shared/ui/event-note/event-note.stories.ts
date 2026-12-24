import type { Meta, StoryObj } from '@storybook/vue3-vite'
import EventNote from './event-note.vue'

export default {
  title: 'Shared/EventNote',
  component: EventNote,
  render: (args) => ({
    components: { EventNote },
    setup: () => ({ args }),
    template: '<EventNote v-bind="args"><b>The template is not filled in.</b> The person would read <code>{{ "{{ name }}" }}</code></EventNote>'
  })
} as Meta<typeof EventNote>

export const Default: StoryObj<typeof EventNote> = { args: { tone: 'info' } }
export const Warning: StoryObj<typeof EventNote> = { args: { tone: 'warn' } }
export const Failure: StoryObj<typeof EventNote> = { args: { tone: 'err' } }
