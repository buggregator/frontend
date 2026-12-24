<script lang="ts" setup>
import { Handle, Position } from '@vue-flow/core'
import { computed } from 'vue'
import type { GraphNode } from '../../lib/call-graph'
import { NODE_HEIGHT, NODE_WIDTH } from '../../lib/vue-flow'

type Props = {
  data: GraphNode
  // What it cost in the chosen metric, and its part of the whole, 0 to 1.
  value: string
  share: number
  selected?: boolean
  // On the longest path.
  hot?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ select: []; reach: [] }>()

const size = { width: `${NODE_WIDTH}px`, height: `${NODE_HEIGHT}px` }
const percent = computed(() => Math.round(Math.min(1, Math.max(0, props.share)) * 100))
const calls = computed(() => (props.data.recursive ? `calls itself ${props.data.recursive.toLocaleString('en')} times` : ''))
// Tab came to it: it may stand outside of the picture.
const onFocus = (e: FocusEvent) => {
  if ((e.target as HTMLElement).matches(':focus-visible')) emit('reach')
}
</script>

<template>
  <button
    type="button"
    class="graph-node"
    :class="{ 'graph-node--selected': selected, 'graph-node--hot': hot }"
    :style="size"
    :title="data.name"
    :aria-label="[data.name, value, `${percent}%`, calls].filter(Boolean).join(', ')"
    :aria-pressed="!!selected"
    @click="emit('select')"
    @focus="onFocus"
  >
    <span class="graph-node__name">{{ data.shortName }}</span>
    <span class="graph-node__line">
      <span class="graph-node__value">{{ value }}</span>
      <span
        v-if="calls"
        class="graph-node__self"
      >{{ calls }}</span>
      <span
        v-else
        class="graph-node__track"
      ><span
        class="graph-node__bar"
        :style="{ width: `max(2px, ${percent}%)` }"
      /></span>
    </span>

    <Handle
      type="target"
      :position="Position.Top"
      class="graph-node__handle"
    />
    <Handle
      type="source"
      :position="Position.Bottom"
      class="graph-node__handle"
    />
  </button>
</template>

<style lang="scss" scoped>
.graph-node {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  padding: 0 12px;
  border: 1px solid var(--line-strong, rgb(var(--gray-400)));
  border-radius: 6px 6px 18px 18px;
  background: var(--card);
  color: var(--text);
  text-align: left;
  cursor: pointer;

  &:hover {
    border-color: var(--focus);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.graph-node--hot {
  border-color: var(--accent);
}

.graph-node--selected {
  border-color: var(--focus);
  background: var(--chosen);
  box-shadow: 0 0 0 1px var(--focus);
}

.graph-node__name {
  overflow: hidden;
  max-width: 100%;
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.graph-node__line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.4;
}

.graph-node__value {
  @apply font-mono;

  white-space: nowrap;
}

.graph-node__self {
  overflow: hidden;
  font-size: 11.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.graph-node__track {
  flex: none;
  width: 80px;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--field);
}

.graph-node__bar {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: rgb(var(--blue-500));
}

.graph-node--hot .graph-node__bar {
  background: var(--accent);
}

.graph-node__handle {
  opacity: 0;
  pointer-events: none;
}
</style>
