<script lang="ts" setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useKindCounts } from '@/entities/sentry/lib'
import { Tabs, type TabItem } from '@/shared/ui'
import { observabilityTabOf, observabilityTabs } from './observability-tabs'

// The tabs of the «Observability» screen (menu variant C, #9246): Errors,
// Traces and Logs with their counts — the menu's numbers. Switching keeps the
// shared filters (observability-tabs.ts).
// block: on a phone, the full-width track under the header (design #9236 C):
// the header row has no room for the crumbs and three tabs.
withDefaults(defineProps<{ block?: boolean }>(), { block: false })

const route = useRoute()
const { counts } = useKindCounts()

const tabs = computed<TabItem[]>(() =>
  observabilityTabs(counts.value, route.query).map((t) => ({
    id: t.id,
    label: t.label,
    to: t.to,
    count: t.count
  }))
)
const current = computed(() => observabilityTabOf(route.name, route.query) ?? undefined)
</script>

<template>
  <Tabs
    :class="{ 'observability-tabs--block': block }"
    as="link"
    :tabs="tabs"
    :current="current"
    label="Observability"
    test-prefix="obs-tab-"
  />
</template>

<style lang="scss" scoped>
.observability-tabs--block {
  @apply w-full;

  :deep(.ui-tabs__track) {
    @apply w-full;
  }
  :deep(.ui-tabs__tab) {
    @apply flex-1 justify-center min-h-[2.375rem];
  }
}
</style>
