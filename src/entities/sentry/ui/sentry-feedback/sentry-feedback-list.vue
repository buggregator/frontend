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
  @apply flex flex-col gap-2 p-3 sm:p-4 max-w-3xl;
}
</style>
