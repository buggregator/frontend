import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { PAGE_TYPES } from '@/shared/constants'
import FeedControls from './feed-controls.vue'

export default {
  title: 'Widgets/FeedControls',
  component: FeedControls,
  render: (args) => ({
    components: { FeedControls },
    setup: () => ({ args }),
    // The buttons take their look from the header they stand in.
    template: '<div class="app-header" style="display: flex; gap: 6px"><FeedControls v-bind="args" /></div>'
  })
} as Meta<typeof FeedControls>

export const Default: StoryObj<typeof FeedControls> = {
  args: { title: 'All events', type: PAGE_TYPES.ALL_EVENT_TYPES }
}
