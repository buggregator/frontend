<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { SetupGuide } from '@/widgets/ui'
import {
  feedbackRow,
  onSentryEvent,
  SentryFeedbackDetail,
  SentryFeedbackList,
  useSentryFeedbackList
} from '@/entities/sentry'
import { wordOf } from '@/shared/lib/formats/count-text'
import { usePane, usePaneTitle, useRowList } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RowList, SkeletonLoader, StatusPanel } from '@/shared/ui'

usePaneTitle('Sentry Feedback | Buggregator')

// Every piece of user feedback (#6604), also what was sent without an error.
const { items, hasLoaded, error, isInitialLoading, total, page, fetchList } = useSentryFeedbackList()

// Beside the list (Desk): the one the address names, `?id=`.
const route = useRoute()
const isDetail = usePane()?.name === 'detail'
const picked = computed(() => items.value.find(({ id }) => id === route.query.id))
const rows = computed(() => items.value.map(feedbackRow))
// Not wide: its cards there have no link to one feedback that the keys could follow.
const asRows = useRowList(() => rows.value, () => isInitialLoading.value, () => ({ canBeWide: false }))

// The project and the period are mixed into the request; refetch on a change.
const { activeProjectKey, period } = storeToRefs(useEventsStore())

watch([activeProjectKey, period], () => {
  page.value = 1
  hasLoaded.value = false
  fetchList()
})

onMounted(() => {
  fetchList()
})

onSentryEvent(() => {
  fetchList()
}, ['feedback'])
</script>

<template>
  <div class="sentry-feedback-page">
    <StatusPanel
      v-if="error"
      tone="error"
      title="Could not load feedback"
      :text="error"
      action-label="Try again"
      @action="fetchList"
    />

    <SkeletonLoader
      v-else-if="isInitialLoading"
      variant="card"
      :rows="6"
      aria-label="Loading feedback"
    />

    <div
      v-else-if="isDetail"
      class="sentry-feedback-page__one"
    >
      <SentryFeedbackDetail
        v-if="picked"
        :item="picked"
      />
      <StatusPanel
        v-else
        compact
        title="This feedback is not in the list"
        text="It was deleted, or it is older than the period the list shows."
      />
    </div>

    <SetupGuide
      v-else-if="items.length === 0"
      section-id="sentry-feedback"
      section-title="Feedback"
      kicker="Feedback"
    />

    <RowList
      v-else-if="asRows"
      label="User feedback"
      :rows="rows"
    />

    <SentryFeedbackList
      v-else
      :items="items"
    />

    <div
      v-if="!isDetail && !error && !isInitialLoading && total > 0"
      class="sentry-feedback-page__footer"
    >
      {{ total }} feedback {{ wordOf(total, 'entry', 'entries') }}<template v-if="total > items.length">
        , the newest {{ items.length }} shown
      </template>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.sentry-feedback-page {
  @apply flex flex-col h-full;
}

.sentry-feedback-page__one {
  padding: 16px 18px;
}

.sentry-feedback-page__footer {
  padding: 0 16px 16px;
  color: var(--text-3);
  font-size: 12px;
}
</style>
