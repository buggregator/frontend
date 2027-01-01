<script lang="ts" setup>
import { computed } from 'vue'
import { usePane } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { useLiveState } from '../layout-sidebar'

// «Live» at the bottom of the list: says whether new events come, a click pauses.
const live = useLiveState()
const events = useEventsStore()
// The same number as over the list: what waited there before the pause too.
const list = usePane()?.list
const fresh = computed(() => events.newWhilePaused + (list?.value?.held ?? 0))
const label = computed(() => (live.state === 'paused' && fresh.value ? `Paused, ${fresh.value} new` : live.label))
const hint = computed(() =>
  live.state === 'paused' ? `Paused, ${fresh.value} new. Click to resume (P)` : live.text
)
</script>

<template>
  <button
    type="button"
    class="desk-live"
    :title="hint"
    :aria-disabled="!live.isUp || undefined"
    data-test="live-control"
    @click="live.isUp && events.togglePause()"
  >
    <span
      class="desk-live__dot"
      :class="`desk-live__dot--${live.state}`"
    />
    <span role="status">{{ label }}</span>
  </button>
</template>

<style lang="scss">
.desk-live {
  display: flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  padding: 0 8px 0 6px;
  border-radius: 6px;
  color: var(--text-2);

  &:hover {
    background: var(--desk-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
  }

  @media (max-width: 700px) {
    height: 40px;
  }
}

.desk-live__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ok);

  &--paused,
  &--reconnecting {
    background: none;
    box-shadow: inset 0 0 0 2px var(--warn);
  }

  &--lost {
    background: var(--err);
  }
}
</style>
