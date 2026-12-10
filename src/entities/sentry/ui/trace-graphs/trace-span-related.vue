<script lang="ts" setup>
import { computed } from 'vue'
import { RouteName } from '@/shared/types'
import type { SentryRelatedError } from '../../types'

// What else the trace has about one span (#9243): its errors, the logs and the
// profile. Errors are the span's own once the server says which span each
// came from (#9277, not sent yet); until then, a way to the trace's errors.
// Logs have no span filter on the server yet: a way to the trace's logs.

type Props = {
  spanId: string
  errors: SentryRelatedError[]
  logCount: number
  // The transaction's profile: it belongs to the root span.
  profileUuid?: string | null
  isRoot: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{ 'open-view': [view: 'errors' | 'logs'] }>()

const knowsSpans = computed(() =>
  props.errors.some((e) => typeof e.span_id === 'string' && e.span_id !== '')
)
const spanErrors = computed(() =>
  knowsSpans.value ? props.errors.filter((e) => e.span_id === props.spanId) : []
)
const traceErrors = computed(() => (knowsSpans.value ? 0 : props.errors.length))
const profile = computed(() => (props.isRoot ? (props.profileUuid ?? '') : ''))
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const hasAny = computed(
  () =>
    spanErrors.value.length > 0 ||
    traceErrors.value > 0 ||
    props.logCount > 0 ||
    profile.value !== ''
)
</script>

<template>
  <div
    v-if="hasAny"
    class="span-related"
    data-test="span-related"
  >
    <div class="span-related__title">
      Related
    </div>
    <ul class="span-related__list">
      <li
        v-for="err in spanErrors"
        :key="err.id"
      >
        <RouterLink
          :to="{ name: RouteName.SentryExceptionDetail, params: { id: err.id } }"
          class="span-related__link span-related__link--error"
          data-test="span-related-error"
        >
          {{ err.exception_type || 'Error' }}
        </RouterLink>
      </li>
      <li v-if="traceErrors">
        <button
          type="button"
          class="span-related__link span-related__link--error"
          data-test="span-related-trace-errors"
          @click="emit('open-view', 'errors')"
        >
          {{ plural(traceErrors, 'error') }} in this trace
        </button>
      </li>
      <li v-if="logCount">
        <button
          type="button"
          class="span-related__link"
          data-test="span-related-logs"
          @click="emit('open-view', 'logs')"
        >
          {{ plural(logCount, 'log') }} in this trace
        </button>
      </li>
      <li v-if="profile">
        <RouterLink
          :to="{ name: RouteName.EventPage, params: { type: 'profiler', id: profile } }"
          class="span-related__link"
          data-test="span-related-profile"
        >
          Profile
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
.span-related {
  @apply px-3 py-2 border-t border-gray-200 dark:border-gray-700 text-xs;
}

.span-related__title {
  @apply text-2xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-1;
}

.span-related__list {
  @apply flex flex-wrap gap-x-4 gap-y-1;
}

.span-related__link {
  @apply text-blue-600 dark:text-blue-400 hover:underline;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 rounded;
}

.span-related__link--error {
  @apply text-red-600 dark:text-red-400;
}
</style>
