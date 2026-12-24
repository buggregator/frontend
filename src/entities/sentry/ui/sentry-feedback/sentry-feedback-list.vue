<script lang="ts" setup>
import type { SentryFeedback } from '../../types'
import SentryFeedbackItem from './sentry-feedback-item.vue'

type Props = { items: SentryFeedback[] }

defineProps<Props>()
</script>

<template>
  <div
    class="feedback-list"
    data-test="sentry-feedback-list"
  >
    <SentryFeedbackItem
      v-for="item in items"
      :key="item.id"
      :item="item"
      show-error
    />
  </div>
</template>

<style lang="scss" scoped>
.feedback-list {
  display: grid;
  gap: 8px;
  max-width: 1432px;
  padding: 12px 16px;
}

@media (max-width: 700px) {
  .feedback-list {
    padding: 10px;
  }
}
</style>
