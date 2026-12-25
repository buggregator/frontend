import type { Meta, StoryObj } from '@storybook/vue3-vite'
import DayLine from './day-line.vue'

export default {
  title: 'Shared/DayLine',
  component: DayLine
} as Meta<typeof DayLine>

export const Default: StoryObj<typeof DayLine> = { args: { day: 'Yesterday, 24 December' } }
