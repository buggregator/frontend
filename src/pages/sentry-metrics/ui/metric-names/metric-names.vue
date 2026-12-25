<script lang="ts" setup>
import { computed } from 'vue'
import { groupByService, type MetricItem } from '../../lib'
import MetricTypeTag from '../metric-card/metric-type-tag.vue'

// The metrics by name, by service, beside the wall of their charts.
type Props = { items: MetricItem[]; selectedId: string }

const props = defineProps<Props>()
const emit = defineEmits<{ open: [id: string]; all: [] }>()
const groups = computed(() => groupByService(props.items))
</script>

<template>
  <nav
    class="metric-names"
    aria-label="Metrics"
    @keydown.esc="selectedId && emit('all')"
  >
    <button
      type="button"
      class="metric-names__row metric-names__row--all"
      :class="{ 'metric-names__row--on': !selectedId }"
      :aria-current="!selectedId ? 'true' : undefined"
      @click="emit('all')"
    >
      All metrics <span class="metric-names__count">{{ items.length }}</span>
    </button>
    <section
      v-for="group in groups"
      :key="group.service"
      :aria-label="group.service || 'No service'"
    >
      <h2 class="metric-names__service">
        {{ group.service || 'No service' }}
      </h2>
      <button
        v-for="item in group.items"
        :id="item.id"
        :key="item.id"
        type="button"
        class="metric-names__row"
        :class="{ 'metric-names__row--on': item.id === selectedId }"
        :aria-current="item.id === selectedId ? 'true' : undefined"
        :title="item.name"
        @click="emit('open', item.id)"
      >
        <span class="metric-names__name">{{ item.name }}</span>
        <MetricTypeTag :type="item.type" />
      </button>
    </section>
  </nav>
</template>

<style lang="scss" scoped>
.metric-names {
  padding: 8px 4px 12px 12px;
}

.metric-names__service {
  padding: 10px 8px 4px;
  color: var(--text-2);
  font-size: 12.5px;
}

.metric-names__row {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 28px;
  padding: 3px 8px;
  border-radius: 6px;
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
}

.metric-names__row--all {
  font-weight: 500;
}

.metric-names__row--on,
.metric-names__row--on:hover {
  background: var(--chosen);
  color: var(--on-chosen);

  :deep(.metric-type) {
    color: inherit;
  }
}

.metric-names__name {
  @apply font-mono;

  min-width: 0;
  overflow: hidden;
  font-size: 12.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
