<script lang="ts" setup>
import { SectionCard } from '@/shared/ui'
import { useEventFeedback } from '../../lib/use-sentry-feedback'
import SentryFeedbackItem from './sentry-feedback-item.vue'

// What users wrote about this error (#6604): on top of the error page, since
// it is often the best clue. Nothing is shown when there is none.
type Props = { eventId: string }

const props = defineProps<Props>()

const { items, error } = useEventFeedback(() => props.eventId)
</script>

<template>
  <SectionCard
    v-if="items.length > 0 || error"
    title="What the user wrote"
    :count="items.length || null"
    class="event-feedback"
    data-test="sentry-event-feedback"
  >
    <p
      v-if="error"
      class="event-feedback__error"
      role="alert"
    >
      Could not load the feedback: {{ error }}
    </p>

    <div class="event-feedback__list">
      <SentryFeedbackItem
        v-for="item in items"
        :key="item.id"
        :item="item"
      />
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.event-feedback__error {
  margin-bottom: 8px;
  color: var(--err);
}

.event-feedback__list {
  display: grid;
  gap: 8px;
}
</style>
