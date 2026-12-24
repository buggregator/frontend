import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { EventTypes } from '../../types'
import EventTile from './event-tile.vue'

export default {
  title: 'Shared/EventTile',
  component: EventTile
} as Meta<typeof EventTile>

const TYPES = Object.values(EventTypes)

export const Every: StoryObj<typeof EventTile> = {
  render: () => ({
    components: { EventTile },
    setup: () => ({ types: TYPES, sizes: ['s', 'm', 'l'] as const }),
    template: `
      <div v-for="size in sizes" :key="size" style="display: flex; gap: 12px; margin-bottom: 12px">
        <EventTile v-for="type in types" :key="type" :type="type" :size="size" />
        <EventTile type="sentry" :size="size" hot />
      </div>`
  })
}
