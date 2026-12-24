<script lang="ts" setup>
import { nextTick, ref, watch } from 'vue'
import { ROOT, type TraceTreeState } from '../../lib/use-trace-tree'
import TraceTreeLevel from './trace-tree-level.vue'

type Props = {
  tree: TraceTreeState
  // How long the whole trace took, s.
  duration?: number
}

const props = withDefaults(defineProps<Props>(), { duration: 0 })

const root = ref<HTMLElement | null>(null)

// A call was revealed, maybe the same one again: bring its row into view and give it focus.
watch(() => props.tree.reveals.value, async () => {
  const offset = props.tree.highlighted.value
  if (offset === null) return
  await nextTick()
  const row = root.value?.querySelector<HTMLElement>(`[data-offset="${offset}"]`)
  if (!row) return
  row.scrollIntoView({ block: 'center' })
  row.focus({ preventScroll: true })
})
</script>

<template>
  <div
    ref="root"
    class="trace-tree"
  >
    <div
      class="trace-tree__head"
      aria-hidden="true"
    >
      <span>Function</span>
      <span>Where</span>
      <span class="trace-tree__num">With children</span>
      <span class="trace-tree__num">Own time</span>
      <span class="trace-tree__num">Memory</span>
    </div>
    <p
      v-if="tree.isLoaded(ROOT) && !tree.childrenOf(ROOT).length && !tree.errorOf(ROOT)"
      class="trace-tree__empty"
    >
      The trace has no calls.
    </p>
    <TraceTreeLevel
      :tree="tree"
      :parent="ROOT"
      :duration="duration"
    />
  </div>
</template>

<style lang="scss" scoped>
.trace-tree {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: 8px;
  background: var(--card);
  container: trace-tree / inline-size;
}

.trace-tree__head {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr) 96px 78px 78px;
  gap: 12px;
  align-items: center;
  height: 32px;
  padding: 0 14px;
  color: var(--text-3);
  font-size: 12px;
}

.trace-tree__num {
  text-align: right;
}

.trace-tree__empty {
  padding: 12px 14px;
  color: var(--text-2);
  font-size: 13px;
}

@container trace-tree (max-width: 900px) {
  .trace-tree__head {
    display: none;
  }
}
</style>
