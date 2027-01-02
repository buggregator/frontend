<script lang="ts" setup>
import { computed, ref } from 'vue'
import { countOf } from '@/shared/lib/formats/count-text'
import { EventNote } from '@/shared/ui'
import { findLongestCall } from '../../lib/find-longest-call'
import { longestWait } from '../../lib/longest-wait'
import type { SearchTrace, TraceSearchState } from '../../lib/use-trace-search'
import type { TraceTreeState } from '../../lib/use-trace-tree'
import type { XdebugTraceSummary } from '../../types'
import { TraceSearch } from '../trace-search'
import { TraceTree } from '../trace-tree'

type Props = {
  tree: TraceTreeState
  search: TraceSearchState
  summary: XdebugTraceSummary | null
  duration: number
  // Finds calls without touching the search box.
  find: SearchTrace
}

const props = defineProps<Props>()

const wait = computed(() => longestWait(props.summary))
const state = ref<'idle' | 'busy' | 'failed'>('idle')

// The way to the longest of its calls, unfolded.
const showWait = async () => {
  if (!wait.value || state.value === 'busy') return
  const { func } = wait.value
  state.value = 'busy'
  try {
    const call = await findLongestCall(func, props.summary, props.find)
    if (!call) throw new Error('Not found')
    await props.tree.reveal(call)
    state.value = 'idle'
  } catch {
    state.value = 'failed'
  }
}
</script>

<template>
  <div class="trace-page-tree">
    <EventNote
      v-if="wait"
      data-test="trace-wait"
    >
      <b>{{ wait.percent }}% of the time is one function:</b> <code>{{ wait.func }}</code>, {{ countOf(wait.count, 'call') }}.
      <button
        type="button"
        class="trace-page-tree__show"
        :aria-disabled="state === 'busy'"
        @click="showWait"
      >
        Show it in the tree
      </button>
      <span role="status">{{ state === 'failed' ? ' Could not find it, try the search.' : '' }}</span>
    </EventNote>
    <TraceSearch
      :search="search"
      @reveal="tree.reveal($event)"
    />
    <TraceTree
      :tree="tree"
      :duration="duration"
    />
  </div>
</template>

<style lang="scss" scoped>
.trace-page-tree {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.trace-page-tree__show {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}
</style>
