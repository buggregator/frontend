<script lang="ts" setup>
import { computed } from 'vue'
import { PLUGINS_PATH } from '@/shared/lib/plugin-words'
import { Tabs, type TabItem } from '@/shared/ui'

// The section's tabs: the cards that came, and the files that make them.
const props = defineProps<{ current: 'cards' | 'plugins'; cards?: number }>()

const tabs = computed<TabItem[]>(() => [
  { id: 'cards', label: 'Cards', to: '/plugin', count: props.cards || null },
  { id: 'plugins', label: 'Plugins', to: PLUGINS_PATH }
])
</script>

<template>
  <Tabs
    as="link"
    :tabs="tabs"
    :current="current"
    label="Plugins"
    test-prefix="plugin-tab-"
  />
</template>
