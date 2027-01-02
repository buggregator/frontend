<script lang="ts" setup>
import { computed, inject } from 'vue'
import { useRoute } from 'vue-router'
import { Tabs } from '@/shared/ui'
import { deskTabs } from './desk-layout'
import { ENTRY_IS_THERE } from './use-desk-words'

// The pages that share one word of the menu.
const props = defineProps<{ counts?: Record<string, number> }>()
const route = useRoute()
const isThere = inject(ENTRY_IS_THERE, () => true)
const section = computed(() => deskTabs(route, isThere))
const tabs = computed(() => section.value?.tabs.map((tab) => ({ ...tab, count: tab.count ?? props.counts?.[tab.id] })) ?? [])
</script>

<template>
  <Tabs
    v-if="section"
    class="desk-tabs"
    as="link"
    :tabs="tabs"
    :current="section.current"
    :label="section.label"
    test-prefix="desk-tab-"
  />
</template>
