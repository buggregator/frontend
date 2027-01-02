<script lang="ts" setup>
import { computed } from 'vue'
import { AppButton, SectionCard, SegmentedControl, SelectField, SkeletonLoader } from '@/shared/ui'
import { TimeChart } from '@/shared/ui/time-chart'
import type { useTopicChart } from '../../lib'

// One number of the topic over the last five minutes.
const props = defineProps<{ of: ReturnType<typeof useTopicChart>; numbers: string[] }>()
const { field, pick, chart, state, error, load } = props.of

// More names than fit into a row are a list.
const MOST_IN_ROW = 4
const options = computed(() => props.numbers.map((name) => ({ value: name, label: name || 'Whole value' })))
const domain = computed(() => {
  const { from = 0, step = 1, steps = 1 } = chart.value ?? {}
  return { from, to: from + step * steps }
})
const model = computed({ get: () => field.value ?? '', set: pick })
</script>

<template>
  <SectionCard
    title="Last 5 minutes"
    data-test="mqtt-chart"
  >
    <div class="topic-chart">
      <SegmentedControl
        v-if="options.length > 1 && options.length <= MOST_IN_ROW"
        v-model="model"
        :options="options"
        label="Field"
        class="topic-chart__field"
      />
      <SelectField
        v-else-if="options.length > MOST_IN_ROW"
        v-model="model"
        :options="options"
        label="Field"
        class="topic-chart__field"
      />
      <TimeChart
        v-if="chart"
        :data="chart"
        :domain="domain"
        :height="150"
        :label="`${field || 'Value'}, the last 5 minutes`"
        :pickable="false"
      />
      <SkeletonLoader
        v-else-if="state === 'loading'"
        variant="card"
        :rows="2"
        aria-label="Loading the chart"
      />
      <p
        v-else-if="state === 'error'"
        class="topic-chart__none topic-chart__none--error"
        role="alert"
      >
        Could not load the chart. {{ error }}
        <AppButton @click="load">
          Try again
        </AppButton>
      </p>
      <p
        v-else
        class="topic-chart__none"
      >
        No value in the last 5 minutes. The line goes on with the next message.
      </p>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.topic-chart {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.topic-chart__field {
  align-self: flex-start;
  max-width: 100%;
  overflow-x: auto;
}

.topic-chart__none {
  color: var(--text-2);
}

.topic-chart__none--error {
  color: var(--err);
}
</style>
