<script lang="ts" setup>
import { computed } from 'vue'
import { RouteName } from '@/shared/types'
import { StatusPanel, IconSvg } from '@/shared/ui'

// The Exceptions tab when no exception came but traces or logs did (#9237):
// say what arrived and where it is, not «Send your first exception».
const props = defineProps<{ traces: number; logs: number }>()

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const arrived = computed(() =>
  [
    props.traces > 0 ? plural(props.traces, 'trace') : '',
    props.logs > 0 ? plural(props.logs, 'log') : ''
  ]
    .filter(Boolean)
    .join(', ')
)
</script>

<template>
  <StatusPanel
    title="No exceptions yet"
    :text="`${arrived} arrived.`"
    data-test="sentry-no-exceptions"
  >
    <div class="sentry-no-exc__links">
      <RouterLink
        v-if="traces > 0"
        :to="{ name: RouteName.SentryTraces }"
        class="sentry-no-exc__link"
        data-test="sentry-no-exceptions-traces"
      >
        Open traces <IconSvg
          name="arrow-right"
          size="sm"
        />
      </RouterLink>
      <RouterLink
        v-if="logs > 0"
        :to="{ name: RouteName.SentryLogs }"
        class="sentry-no-exc__link"
        data-test="sentry-no-exceptions-logs"
      >
        Open logs <IconSvg
          name="arrow-right"
          size="sm"
        />
      </RouterLink>
    </div>
  </StatusPanel>
</template>

<style lang="scss" scoped>
.sentry-no-exc__links {
  @apply flex flex-wrap justify-center gap-2;
}

.sentry-no-exc__link {
  @apply px-3 py-1.5 rounded-md text-sm font-medium;
  @apply bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900;
  @apply hover:bg-gray-700 dark:hover:bg-white transition-colors;
  @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500;
}
</style>
