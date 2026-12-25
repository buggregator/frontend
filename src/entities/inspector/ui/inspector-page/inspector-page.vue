<script lang="ts" setup>
import { computed } from 'vue'
import { formatDate } from '@/shared/lib/formats/date-time'
import type { NormalizedEvent } from '@/shared/types'
import { EventNote, EventTag, EventView, FactLine } from '@/shared/ui'
import { errorsOf, hostText, resultOf } from '../../lib/inspector-details'
import { msText, toNumber, transactionOf } from '../../lib/inspector-segments'
import { inspectorTimestampToDate } from '../../lib/inspector-timestamp'
import type { Inspector } from '../../types'
import { useInspectorSections } from './use-inspector-sections'

type Props = {
  event: NormalizedEvent<Inspector>
}

const props = defineProps<Props>()

const transaction = computed(() => transactionOf(props.event.payload))
const sections = useInspectorSections(() => props.event)
const errors = computed(() => errorsOf(props.event.payload))
const result = computed(() => resultOf(props.event.payload))

const facts = computed(() => {
  const { duration, memory_peak: memory } = transaction.value
  return [
    { label: 'Took', value: duration ? msText(toNumber(duration)) : '' },
    // The SDK sends it in MB (audit 5.18).
    { label: 'Peak memory', value: memory ? `${Number(Number(memory).toFixed(2))} MB` : '' },
    { label: 'Ran on', value: hostText(props.event.payload) }
  ]
})
// When it began, by the clock of the app.
const time = computed(() => {
  const date = inspectorTimestampToDate(transaction.value.timestamp) ?? props.event.date
  return date ? formatDate(date) : ''
})
</script>

<template>
  <EventView
    :type="event.type"
    :title="transaction.name || 'Transaction'"
    :sections="sections"
  >
    <template
      v-if="errors.length"
      #note
    >
      <EventNote
        v-for="(error, i) in errors"
        :key="i"
        tone="err"
        class="inspector-page__error"
        data-test="inspector-error"
      >
        <b>{{ error.message }}</b>
        <div v-if="error.name || error.place">
          {{ error.name }} <code>{{ error.place }}</code>
        </div>
      </EventNote>
    </template>

    <template #facts>
      <EventTag v-if="transaction.type">
        {{ transaction.type }}
      </EventTag>
      <EventTag :tone="result.tone">
        {{ result.text }}
      </EventTag>
      <FactLine
        class="inspector-page__facts"
        :facts="facts"
      />
      <time
        v-if="time"
        class="inspector-page__time"
      >{{ time }}</time>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.inspector-page__error {
  margin-bottom: 12px;
}

.inspector-page__facts {
  margin: 0 8px;
}

.inspector-page__time {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}
</style>
