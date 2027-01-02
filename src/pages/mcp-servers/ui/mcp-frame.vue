<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { PageFrame } from '@/widgets/ui'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { Tabs } from '@/shared/ui'
import { useProblemCount } from '../lib'

// The frame of every page of the MCP section: its tabs, and on them how many
// problems there are.
type Props = {
  current: RouteName
  heading?: string
  // The page that lists the problems knows their number itself.
  problems?: number
}
const props = defineProps<Props>()

const { activeProjectKey } = storeToRefs(useEventsStore())
const asked = props.problems === undefined ? useProblemCount(computed(() => activeProjectKey.value)) : null
const count = computed(() => props.problems ?? asked?.value ?? 0)
const tabCounts = computed((): Record<string, number> => {
  const counts: Record<string, number> = {}
  if (count.value) counts[RouteName.McpProblems] = count.value
  return counts
})

const TABS = [
  { id: RouteName.McpTimeline, label: 'Timeline' }, { id: RouteName.McpCalls, label: 'Calls' },
  { id: RouteName.McpServers, label: 'Servers' }, { id: RouteName.McpTools, label: 'Tools' },
  { id: RouteName.McpProblems, label: 'Problems' }, { id: RouteName.McpConnect, label: 'Connect' }
]
const tabs = computed(() => TABS.map((tab) => ({ ...tab, to: { name: tab.id }, count: tabCounts.value[tab.id] })))
</script>

<template>
  <PageFrame
    title="MCP"
    :heading="heading"
    :tab-counts="tabCounts"
  >
    <!-- For a look that draws the tabs a page gives. -->
    <template #tabs>
      <Tabs
        as="link"
        class="mcp-tabs"
        :tabs="tabs"
        :current="current"
        label="MCP"
        test-prefix="mcp-tab-"
      />
    </template>
    <template
      v-if="$slots.controls"
      #controls
    >
      <slot name="controls" />
    </template>
    <slot />
  </PageFrame>
</template>

<style lang="scss" scoped>
// On a phone too they stand in the row of the header, which is no higher.
.mcp-tabs {
  --tabs-h-phone: 28px;
}
</style>
