<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed } from 'vue'
import { useEvents } from '@/shared/lib/use-events'
import { useSettingsStore } from '@/shared/stores'
import { IconSvg } from '@/shared/ui'
import { useKindNav } from '../layout-sidebar/use-kind-nav'
import { kindCards, toObservability } from './kind-cards'

// Home, menu variants B and C (#9246, design #9236 B/C): a card per data kind,
// each a link to its page. In C Errors, Traces and Logs open the
// «Observability» screen on that tab.
const { navVariant } = storeToRefs(useSettingsStore())
const isOn = computed(() => navVariant.value === 'b' || navVariant.value === 'c')
const { groups } = useKindNav(isOn)
const { getItemsCount } = useEvents()

const cards = computed(() => {
  const all = kindCards(groups.value, (t) => getItemsCount.value(t))
  return navVariant.value === 'c' ? all.map(toObservability) : all
})

const cardLabel = (card: { label: string; value: string }) =>
  card.value ? `${card.label}, ${card.value}` : card.label
</script>

<template>
  <nav
    v-if="cards.length"
    class="kind-cards"
    aria-label="What arrived"
    data-test="kind-cards"
  >
    <RouterLink
      v-for="card in cards"
      :key="card.id"
      :to="card.to"
      :aria-label="cardLabel(card)"
      class="kind-cards__card"
      :class="{ 'kind-cards__card--empty': card.empty }"
      :data-test="`kind-card-${card.id}`"
    >
      <span class="kind-cards__head">
        <IconSvg
          class="kind-cards__icon"
          :name="card.icon"
        />
        <span class="kind-cards__label">{{ card.label }}</span>
        <span class="kind-cards__value">{{ card.value }}</span>
      </span>
      <span class="kind-cards__sources">
        <span
          v-for="source in card.sources"
          :key="source"
          class="kind-cards__source"
        >{{
          source
        }}</span>
      </span>
    </RouterLink>
  </nav>
</template>

<style lang="scss" scoped>
.kind-cards {
  @apply grid gap-2 p-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4;
  @apply border-b border-gray-200 dark:border-gray-700;
}

.kind-cards__card {
  @apply flex flex-col gap-2 min-w-0 px-3 py-2.5 rounded;
  @apply border border-gray-200 dark:border-gray-700;
  @apply bg-white dark:bg-gray-800;
  @apply hover:bg-gray-50 dark:hover:bg-gray-700/60;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400;
}

.kind-cards__head {
  @apply flex items-center gap-2 min-w-0;
}

.kind-cards__icon {
  @apply w-4 h-4 shrink-0 text-gray-600 dark:text-gray-400;
}

.kind-cards__label {
  @apply flex-1 truncate text-sm font-semibold text-gray-900 dark:text-gray-100;
}

.kind-cards__value {
  @apply font-mono text-sm font-semibold text-gray-900 dark:text-gray-100;
}

.kind-cards__card--empty {
  .kind-cards__icon {
    @apply text-gray-500 dark:text-gray-500;
  }

  .kind-cards__value {
    @apply font-normal text-gray-500 dark:text-gray-400;
  }
}

.kind-cards__sources {
  @apply flex flex-wrap gap-1;
}

.kind-cards__source {
  @apply px-1.5 py-px rounded-[3px] font-mono text-[11px];
  @apply text-gray-600 bg-gray-100 dark:text-gray-400 dark:bg-white/[0.06];
}
</style>
