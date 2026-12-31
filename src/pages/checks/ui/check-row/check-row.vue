<script lang="ts" setup>
import { fromNow } from '@/shared/lib/formats/date-time'
import { checkName } from '../../lib'
import type { Check } from '../../types'
import RunStrip from '../run-chart/run-strip.vue'
import RunState from '../run-state/run-state.vue'

// A check in the list: its name, how the last run went, the runs before it.
defineProps<{ check: Check; selected: boolean; now: Date }>()
const emit = defineEmits<{ open: [] }>()
</script>

<template>
  <button
    type="button"
    class="check-row"
    :aria-current="selected || undefined"
    data-test="check-row"
    @click="emit('open')"
  >
    <span class="check-row__name">{{ checkName(check).name }}</span>
    <span class="check-row__sub">
      <RunState :run="check.last[0]" />
      <!-- `now` ticks: the words are made again. -->
      <span
        :key="+now"
        class="check-row__when"
      >{{ fromNow(check.last[0].at) }}</span>
    </span>
    <RunStrip
      v-if="check.last.length > 1"
      class="check-row__strip"
      :runs="check.last"
    />
  </button>
</template>

<style lang="scss" scoped>
.check-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 84px;
  gap: 2px 10px;
  align-items: center;
  width: 100%;
  min-height: 52px;
  padding: 7px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text);
  text-align: left;

  &:hover {
    background: var(--card);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  &[aria-current] {
    background: var(--chosen);

    :deep(.run-state),
    .check-row__when {
      color: var(--on-chosen);
    }
  }
}

.check-row__name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.check-row__sub {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1;
  gap: 0 8px;
  min-width: 0;
  font-size: 12px;
}

.check-row__when {
  color: var(--text-3);
}

.check-row__strip {
  grid-row: 1 / 3;
  grid-column: 2;
}
</style>
