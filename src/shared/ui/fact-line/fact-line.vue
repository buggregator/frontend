<script lang="ts" setup>
import type { Fact } from './types'

// Measured facts in one line: «Wall time 242.6 ms  Memory 164.8 KB». A fact
// without a value is not shown.
defineProps<{ facts: Fact[] }>()
</script>

<template>
  <div class="fact-line">
    <span
      v-for="fact in facts.filter((f) => f.value !== '')"
      :key="fact.label"
      :title="fact.hint"
    >{{ fact.label }} <b :class="fact.tone && `fact-line__${fact.tone}`">{{ fact.value }}</b></span>
    <slot />
  </div>
</template>

<style lang="scss" scoped>
.fact-line {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  color: var(--text-2);
  font-size: 12.5px;
  line-height: 20px;
  overflow-wrap: anywhere;

  b {
    @apply font-mono;

    color: var(--text);
    font-size: 12px;
    font-weight: 500;
  }

  .fact-line__ok {
    color: var(--ok);
  }

  .fact-line__err {
    color: var(--err);
  }
}
</style>
