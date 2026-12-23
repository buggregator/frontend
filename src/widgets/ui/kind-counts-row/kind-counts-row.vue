<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useKindCounts } from '@/entities/sentry/lib'
import { useSettingsStore } from '@/shared/stores'
import { EventTypes } from '@/shared/types'
import { observeItems } from '../layout-sidebar/observe-nav'

// Home's counts row, menu variant A (#9245, design #9236): how much of each
// data kind arrived, each a link to its page. The menu's «Observe» model and
// numbers, so the two always agree.
const { navVariant, availableEvents } = storeToRefs(useSettingsStore())
const { counts } = useKindCounts(() => navVariant.value === 'a')

const fmt = (n: number) => n.toLocaleString('en-US')

const items = computed(() => {
  const c = counts.value
  if (navVariant.value !== 'a' || !c) return []
  return observeItems(c, {
    sentry: availableEvents.value.includes(EventTypes.Sentry),
    monolog: availableEvents.value.includes(EventTypes.Monolog)
  }).flatMap((item) => (item.id === 'llm-calls' ? [] : [{ ...item, value: fmt(c[item.id]) }]))
})
</script>

<template>
  <nav
    v-if="items.length"
    class="kind-counts-row"
    aria-label="What arrived"
    data-test="kind-counts-row"
  >
    <RouterLink
      v-for="item in items"
      :key="item.id"
      :to="item.to"
      class="kind-counts-row__item"
      :data-test="`kind-count-${item.id}`"
    >
      <span class="kind-counts-row__value">{{ item.value }}</span>&#32;<span class="kind-counts-row__label">{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<style lang="scss" scoped>
.kind-counts-row {
  @apply flex flex-wrap items-center gap-x-1 gap-y-1 px-4 py-2;
  @apply border-b border-gray-200 dark:border-gray-700;
  @apply text-xs;
}

.kind-counts-row__item {
  @apply inline-block px-2 py-1 rounded-[3px];
  @apply text-gray-600 dark:text-gray-300;
  @apply hover:bg-gray-100 dark:hover:bg-gray-800;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500;
}

.kind-counts-row__item + .kind-counts-row__item::before {
  content: '·';
  @apply mr-2 text-gray-400 dark:text-gray-500;
}

.kind-counts-row__value {
  @apply font-mono font-semibold text-gray-900 dark:text-gray-100;
}
</style>
