<script lang="ts" setup>
import { computed } from 'vue'
import { usePane } from '@/shared/lib/shell'
import { SegmentedControl, type SegmentedOption } from '@/shared/ui'
import { useSentryView, type SentryViewTabName } from '../../lib'

// The view of a Sentry list (#6543), in the line of its filters (#11898):
// icon and label.
// icons: no room for the words.
type Props = { tab: SentryViewTabName; icons?: boolean }

const props = defineProps<Props>()

// Over a list in a pane the shell has them.
const isInPane = !!usePane()
const { views, current, select } = useSentryView(props.tab)
const options = computed<SegmentedOption[]>(() => views.map((v) => ({ value: v.id, label: v.label, icon: v.icon })))
</script>

<template>
  <SegmentedControl
    v-if="!isInPane"
    :model-value="current"
    :options="options"
    :label="tab === 'traces' ? 'Traces view' : 'Exceptions view'"
    size="sm"
    :icon-only="icons"
    test-prefix="view-tab-"
    @update:model-value="select"
  />
</template>
