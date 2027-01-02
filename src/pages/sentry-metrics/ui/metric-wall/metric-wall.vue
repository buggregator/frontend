<script lang="ts" setup>
import { computed, reactive } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { IconSvg } from '@/shared/ui'
import {
  groupByService,
  isOpenAtFirst,
  type ChartChoice,
  type MetricItem
} from '../../lib'
import { MetricCard } from '../metric-card'

// Every metric as a small chart, by service; a service folds.
type Props = {
  items: MetricItem[]
  choiceOf: (item: MetricItem) => ChartChoice
  narrowed: boolean
  selectedId: string
  picked: number | null
}

const props = defineProps<Props>()
const emit = defineEmits<{ open: [id: string]; pick: [id: string, time: number, step: number] }>()

const groups = computed(() => groupByService(props.items))
// Folded or opened by hand; the others follow the length of the wall.
const toggled = reactive(new Map<string, boolean>())
const isOpen = (service: string, index: number) =>
  toggled.get(service) ?? isOpenAtFirst(groups.value, index, props.narrowed)
</script>

<template>
  <div class="metric-wall">
    <section
      v-for="(group, index) in groups"
      :key="group.service"
      :aria-label="group.service || 'No service'"
      data-test="metric-group"
    >
      <h2>
        <button
          type="button"
          class="metric-wall__service"
          :aria-expanded="isOpen(group.service, index)"
          @click="toggled.set(group.service, !isOpen(group.service, index))"
        >
          <IconSvg
            name="chevron-down"
            size="sm"
            class="metric-wall__chevron"
          />
          {{ group.service || 'No service' }}
          <span class="metric-wall__count">
            {{ plainCountOf(group.items.length, 'metric') }}
          </span>
        </button>
      </h2>
      <div
        v-if="isOpen(group.service, index)"
        class="metric-wall__grid"
      >
        <MetricCard
          v-for="item in group.items"
          :key="item.id"
          :item="item"
          :choice="choiceOf(item)"
          :selected="item.id === selectedId"
          :picked="item.id === selectedId ? picked : null"
          @open="emit('open', item.id)"
          @pick="(time, step) => emit('pick', item.id, time, step)"
        />
      </div>
    </section>
  </div>
</template>

<style lang="scss" scoped>
@use '../metrics' as m;

.metric-wall {
  @apply flex flex-col gap-2.5;
}

.metric-wall__service {
  @include m.focus;
  @apply flex items-center gap-2 w-full h-8 rounded text-left font-semibold;
  @apply text-gray-800 dark:text-gray-100;
  font-size: 13px;

  @media (max-width: 639px) {
    @apply h-11;
  }
}

.metric-wall__chevron {
  @apply transition-transform motion-reduce:transition-none;

  [aria-expanded='false'] > & {
    transform: rotate(-90deg);
  }
}

.metric-wall__count {
  @apply text-xs font-normal text-gray-600 dark:text-gray-400;
}

.metric-wall__grid {
  @apply grid gap-3;
  grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr));
}
</style>
