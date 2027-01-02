<script lang="ts" setup>
import { refDebounced } from '@vueuse/core'
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { senderText, type MqttMessage, type MqttTopicDetail } from '@/entities/mqtt'
import { countOf } from '@/shared/lib/formats/count-text'
import { RouteName } from '@/shared/types'
import { SectionCard, SkeletonLoader } from '@/shared/ui'
import { PlainTag } from '@/shared/ui/plain-tag'
import { useTopicChart, useTopicHistory } from '../../lib'
import TopicChart from './topic-chart.vue'
import TopicHistory from './topic-history.vue'
import TopicValue from './topic-value.vue'

// One topic: its last value and what changed in it, its numbers, who sends, what was before.
const props = defineProps<{ detail: MqttTopicDetail; most: number }>()

const topic = computed(() => props.detail.topic)
const id = computed(() => topic.value.id)
const numbers = computed(() => props.detail.numbers)

// ---- its messages, and those of them that were searched for ------------------------
const history = useTopicHistory(id, ref(''))
const search = ref('')
const q = refDebounced(computed(() => search.value.trim()), 300)
const found = useTopicHistory(computed(() => (q.value ? id.value : null)), q)
const chart = useTopicChart(id, numbers)

const last = computed<MqttMessage | undefined>(() => history.rows.value[0])
// Kept as it is: it may leave the list while it is compared with.
const picked = shallowRef<MqttMessage | null>(null)
watch(id, () => {
  picked.value = null
  search.value = ''
}, { flush: 'sync' })
const was = computed(() => picked.value ?? history.rows.value[1] ?? null)

const valueCard = useTemplateRef<HTMLElement>('valueCard')
const chartCard = useTemplateRef<HTMLElement>('chartCard')
const show = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: 'nearest' })
const compare = (message: MqttMessage) => {
  picked.value = message.id === last.value?.id || message.id === picked.value?.id ? null : message
  show(valueCard.value)
}
const toChart = (field: string) => {
  chart.pick(field)
  show(chartCard.value)
}

defineExpose({
  refresh: () => {
    history.refresh()
    found.refresh()
    chart.refresh()
  }
})
</script>

<template>
  <article class="topic-open">
    <header class="topic-open__head">
      <h2>{{ topic.name }}</h2>
      <PlainTag v-if="topic.retained">
        retained
      </PlainTag>
      <PlainTag>QoS {{ topic.qos }}</PlainTag>
      <span class="topic-open__dim">{{ countOf(topic.count, 'message') }}, {{ topic.per_minute.toLocaleString('en-US') }} in the last minute</span>
    </header>

    <div ref="valueCard">
      <TopicValue
        v-if="last"
        :message="last"
        :was="was"
        :is-first="topic.count <= 1"
        :is-picked="!!picked"
        :numbers="numbers"
        :charted="chart.field.value"
        @previous="picked = null"
        @chart="toChart"
      />
      <SkeletonLoader
        v-else-if="history.state.value === 'loading'"
        variant="card"
        :rows="4"
        aria-label="Loading the value"
      />
    </div>

    <div
      v-if="numbers.length"
      ref="chartCard"
    >
      <TopicChart
        :of="chart"
        :numbers="numbers"
      />
    </div>

    <SectionCard
      v-if="detail.senders.length"
      title="Who sends"
      :count="detail.senders.length"
      flush
    >
      <ul class="topic-open__senders">
        <li
          v-for="sender in detail.senders"
          :key="`${sender.client_id} ${sender.by}`"
        >
          <RouterLink
            v-if="sender.client_id !== null"
            :to="{ name: RouteName.MqttConnections, query: { client: String(sender.client_id) } }"
            class="topic-open__sender"
          >
            {{ senderText({ from: { ...sender, sure: true } }) }}
          </RouterLink>
          <span v-else>{{ senderText({ from: { ...sender, sure: true } }) }}</span>
          <span class="topic-open__dim">{{ countOf(sender.count, 'message') }}</span>
        </li>
      </ul>
    </SectionCard>

    <TopicHistory
      v-model:search="search"
      :of="q ? found : history"
      :count="topic.count"
      :most="most"
      :newest-id="last?.id ?? null"
      :compared-id="was?.id ?? null"
      @compare="compare"
    />
  </article>
</template>

<style lang="scss" scoped>
.topic-open {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;

  > div:empty {
    display: none;
  }
}

.topic-open__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;

  h2 {
    @apply font-mono;

    min-width: 0;
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
}

.topic-open__dim {
  color: var(--text-3);
  font-size: 12.5px;
}

.topic-open__senders li {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  align-items: center;
  justify-content: space-between;
  min-height: 36px;
  padding: 6px 14px;

  & + li {
    border-top: 1px solid var(--edge);
  }
}

.topic-open__sender {
  @apply font-mono;

  color: var(--link);
  font-size: 12.5px;
  overflow-wrap: anywhere;

  &:hover {
    text-decoration: underline;
  }
}
</style>
