import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { EventTypes, LocalStorageKeys, type EventId } from '@/shared/types'
import ShellCalm from './shell-calm.vue'

export default {
  title: 'Widgets/ShellCalm',
  component: ShellCalm,
  globals: { look: 'a' },
  parameters: { layout: 'fullscreen' }
} as Meta<typeof ShellCalm>

export const Default: StoryObj<typeof ShellCalm> = {
  args: { title: 'All events', count: { shown: 13, total: 500 } },
  render: (args) => ({
    components: { ShellCalm },
    setup: () => ({ args }),
    template: '<ShellCalm v-bind="args"><p style="padding: 16px">The page</p></ShellCalm>'
  })
}

// The menu as a strip. Its icons are measured in .storybook/screenshots/check-strip.mjs.
export const Folded: StoryObj<typeof ShellCalm> = {
  ...Default,
  render: (args) => ({
    components: { ShellCalm },
    setup: () => {
      window.localStorage.setItem(LocalStorageKeys.SidebarCollapsed, 'true')
      useSettingsStore().availableEvents = Object.values(EventTypes)
      // «Favorites» has a number too.
      useEventsStore().lockedIds = ['1', '2'] as EventId[]
      useEventsStore().projects.available = [
        { key: 'default', name: 'Default', is_default: true },
        { key: 'shop', name: 'Shop', is_default: false }
      ]
      return { args }
    },
    template: '<ShellCalm v-bind="args"><p style="padding: 16px">The page</p></ShellCalm>'
  })
}
