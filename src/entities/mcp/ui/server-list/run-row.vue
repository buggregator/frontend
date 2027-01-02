<script lang="ts" setup>
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { countOf } from '@/shared/lib/formats/count-text'
import { durationText, startedText } from '../../lib/call-words'
import type { McpRunInfo } from '../../types'

// One run in the list of the timeline: a link that opens it beside the list.
const props = defineProps<{ run: McpRunInfo; to: RouteLocationRaw; selected?: boolean }>()
const started = computed(() => startedText(props.run.started_at))
</script>

<template>
  <RouterLink
    :to="to"
    class="run-row"
    :class="{ 'run-row--on': selected }"
    :aria-current="selected ? 'true' : undefined"
    :data-run="run.id"
  >
    <span class="run-row__top">
      <span class="run-row__name">{{ run.title }}</span>
    </span>
    <span class="run-row__sub">
      <span>{{ started }}</span>
      <span>{{ durationText(run.duration_ms) }}</span>
      <span>{{ countOf(run.calls_total, 'call') }}</span>
      <span
        v-if="run.failed"
        class="run-row__failed"
      >{{ run.failed }} failed</span>
    </span>
  </RouterLink>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/list-row' as *;

.run-row {
  @include row;
  @include row-chosen('run-row');
}

.run-row__top {
  @include row-top;
}

.run-row__name {
  min-width: 0;
  overflow-wrap: anywhere;
  font-weight: 600;

  // The question of a person may be a long one.
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.run-row__sub {
  @include row-sub;
}

.run-row__failed {
  color: var(--err);
}
</style>
