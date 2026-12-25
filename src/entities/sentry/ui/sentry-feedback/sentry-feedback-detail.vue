<script lang="ts" setup>
import { computed } from 'vue'
import { KeyValues, SectionCard } from '@/shared/ui'
import { errorText, errorTitle } from '../../lib/error-title'
import { useFeedbackError } from '../../lib/use-sentry-feedback'
import type { SentryFeedback } from '../../types'
import SentryFeedbackItem from './sentry-feedback-item.vue'

// One feedback by itself (Desk, design #12460): what was written, the error
// behind it by its name, and where it happened.
const props = defineProps<{ item: SentryFeedback }>()

const textOfMessage = ({ message }: Record<string, unknown>) =>
  typeof message === 'string' ? message : (message as { formatted?: string } | undefined)?.formatted

const detail = useFeedbackError(() => props.item.event_id)
const error = computed(() => {
  if (!detail.value) return undefined
  const { exceptions, payload } = detail.value
  // The one thrown last stands first.
  const main = { ...exceptions?.[0], message: textOfMessage(payload) }
  return { title: errorTitle(main), text: main.exception_type ? errorText(main) : '' }
})
type Named = { name?: string; version?: string }
const nameOf = (it?: Named) => [it?.name, it?.version].filter(Boolean).join(' ')
const where = computed(() => {
  const contexts = (detail.value?.payload?.contexts ?? {}) as { browser?: Named; os?: Named }
  return [
    { label: 'Page', value: props.item.url },
    { label: 'Release', value: detail.value?.release },
    { label: 'Browser', value: [nameOf(contexts.browser), nameOf(contexts.os)].filter(Boolean).join(', ') }
  ].filter(({ value }) => value)
})
</script>

<template>
  <div class="feedback-detail">
    <SentryFeedbackItem
      :item="item"
      :error="error"
      show-error
    />
    <SectionCard
      v-if="where.length"
      title="Where"
      data-test="feedback-where"
    >
      <KeyValues :rows="where" />
    </SectionCard>
  </div>
</template>

<style lang="scss" scoped>
.feedback-detail {
  display: grid;
  gap: 12px;
}
</style>
