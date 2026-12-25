<script lang="ts" setup>
import { computed, ref } from 'vue'
import { formatMs, spanLane, splitOtelAttributes } from '@/entities/sentry'
import type { SentrySpan } from '@/entities/sentry/types'
import { AppButton, CodeSnippet, EventTag, KeyValues, SectionCard } from '@/shared/ui'

// The queries, calls or jobs of a request, one card each, by time. Equal ones
// that ran again and again are one card.
const props = defineProps<{ spans: SentrySpan[] }>()

const FIRST = 30
const isOpen = ref(false)

const textOf = (span: SentrySpan, attributes: Record<string, unknown>) =>
  String(attributes['db.query.text'] ?? attributes['db.statement'] ?? span.description ?? '')

const cards = computed(() => {
  const groups = new Map<string, { span: SentrySpan; text: string; rows: { label: string; value: unknown }[]; count: number; took: number; failed: number }>()
  for (const span of [...props.spans].sort((a, b) => a.start_offset_ms - b.start_offset_ms)) {
    const { attributes, status } = splitOtelAttributes(span.attributes)
    const isQuery = spanLane(span) === 'db'
    const text = isQuery ? textOf(span, attributes) : ''
    // A call or a job is worth a card of its own: each has its own answer.
    const key = isQuery ? `${span.service_name}\u0000${text}` : span.span_id
    const same = groups.get(key)
    if (same) {
      same.count++
      same.took += span.duration_ms
      if (span.is_error) same.failed++
      continue
    }
    const said = [status.description].filter(Boolean).map((value) => ({ label: 'Error', value }))
    groups.set(key, {
      span,
      text,
      rows: isQuery ? said : [...said, ...Object.entries(attributes).map(([label, value]) => ({ label, value }))],
      count: 1,
      took: span.duration_ms,
      failed: span.is_error ? 1 : 0
    })
  }
  return [...groups.values()]
})
const shown = computed(() => (isOpen.value ? cards.value : cards.value.slice(0, FIRST)))
</script>

<template>
  <div class="span-list">
    <SectionCard
      v-for="{ span, text, rows, count, took, failed } in shown"
      :key="span.span_id"
      :title="span.description || span.op"
      flush
      data-test="span-card"
    >
      <template #tags>
        <EventTag v-if="count > 1">
          {{ count }} times
        </EventTag>
        <EventTag
          v-if="failed"
          tone="err"
        >
          {{ failed > 1 ? `${failed} failed` : 'failed' }}
        </EventTag>
        <span class="span-list__where">{{ [span.service_name, `at ${formatMs(span.start_offset_ms)}`].filter(Boolean).join(', ') }}</span>
      </template>
      <template #actions>
        <span class="span-list__took">{{ formatMs(took) }}</span>
      </template>
      <KeyValues
        v-if="rows.length"
        :rows="rows"
      />
      <CodeSnippet
        v-if="text"
        :code="text"
        language="sql"
        wrap
      />
    </SectionCard>
    <AppButton
      v-if="shown.length < cards.length"
      @click="isOpen = true"
    >
      Show {{ cards.length - shown.length }} more
    </AppButton>
  </div>
</template>

<style lang="scss" scoped>
.span-list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  justify-items: start;

  > * {
    width: 100%;
  }

  > button {
    width: auto;
  }
}

.span-list__where {
  color: var(--text-2);
  font-size: 12px;
}

.span-list__took {
  @apply font-mono;

  padding-right: 6px;
  color: var(--text-2);
  font-size: 12px;
}
</style>
