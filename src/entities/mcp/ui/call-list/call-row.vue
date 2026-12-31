<script lang="ts" setup>
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { argsLine, durationText } from '../../lib/call-words'
import type { McpCall } from '../../types'
import { CallState } from '../call-state'

// One call in the list: a link that opens it beside the list.
type Props = {
  call: McpCall
  to: RouteLocationRaw
  selected?: boolean
  // Inside an open fold.
  nested?: boolean
}
const props = defineProps<Props>()

const args = computed(() => argsLine(props.call.args_start))
</script>

<template>
  <RouterLink
    :to="to"
    class="call-row"
    :class="{ 'call-row--on': selected, 'call-row--nested': nested }"
    :aria-current="selected ? 'true' : undefined"
    :data-call="call.id"
  >
    <span class="call-row__top">
      <span class="call-row__name">{{ call.name || call.method }}</span>
      <span class="call-row__time">{{ durationText(call.duration_ms) }}</span>
    </span>
    <span class="call-row__sub">
      <CallState
        class="call-row__state"
        :call="call"
      />
      <span>{{ call.server.name }}</span>
      <span
        v-if="args"
        class="call-row__args"
      >{{ args }}</span>
    </span>
  </RouterLink>
</template>

<style lang="scss" scoped>
@use '../mcp-row' as *;

.call-row {
  @include row;
}

.call-row--nested {
  padding-left: 30px;
}

.call-row--on,
.call-row--on:hover {
  background: var(--chosen);

  .call-row__name {
    color: var(--on-chosen);
  }

  .call-row__time,
  .call-row__sub {
    color: var(--text);
  }
}

.call-row__top {
  @include row-top;
}

.call-row__name {
  @include row-name;
}

.call-row__time {
  @include row-time;
}

.call-row__sub {
  @include row-sub;
}

.call-row__args {
  @apply font-mono;

  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
