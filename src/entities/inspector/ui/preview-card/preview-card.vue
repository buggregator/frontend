<script lang="ts" setup>
import { computed } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { FactLine, HighlightText, PreviewCard } from '@/shared/ui'
import { errorsOf } from '../../lib/inspector-details'
import { msText, queriesOf, readSegments, toNumber, transactionOf } from '../../lib/inspector-segments'
import type { Inspector } from '../../types'

type Props = {
  event: NormalizedEvent<Inspector>
}

const props = defineProps<Props>()

const transaction = computed(() => transactionOf(props.event.payload))
const error = computed(() => errorsOf(props.event.payload)[0]?.message ?? '')
const queries = computed(() => queriesOf(readSegments(props.event.payload)))
const facts = computed(() => {
  const { duration, memory_peak: memory } = transaction.value
  const { count, duration: spent } = queries.value
  return [
    { label: 'Duration', value: duration ? msText(toNumber(duration)) : '' },
    { label: 'Peak memory', value: memory ? `${Math.round(Number(memory) * 10) / 10} MB` : '' },
    { label: 'Queries', value: count ? `${count}, ${msText(spent)}` : '' }
  ]
})
</script>

<template>
  <PreviewCard
    :event="event"
    :title="transaction.name || 'Transaction'"
    :subtitle="error"
  >
    <FactLine
      class="inspector-card__facts"
      :facts="facts"
    />
    <code
      v-if="queries.first"
      class="inspector-card__query"
    ><HighlightText :text="queries.first" /></code>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.inspector-card__facts {
  margin-top: 5px;
}

.inspector-card__query {
  @apply font-mono;

  display: block;
  overflow: hidden;
  margin-top: 5px;
  color: var(--text-2);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
