import type { Meta, StoryObj } from '@storybook/vue3-vite'
import type { Uuid } from '@/shared/types'
import EventControls from './event-controls.vue'

export default {
  title: 'Widgets/EventControls',
  component: EventControls,
  render: (args) => ({
    components: { EventControls },
    setup: () => ({ args }),
    // The buttons take their look from the header they stand in.
    template: '<div class="app-header" style="display: flex; gap: 6px"><EventControls v-bind="args" /></div>'
  })
} as Meta<typeof EventControls>

export const Default: StoryObj<typeof EventControls> = {
  args: { eventId: '1' as Uuid, list: '/monolog' }
}
