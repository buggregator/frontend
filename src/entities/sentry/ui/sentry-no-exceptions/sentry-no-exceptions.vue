<script lang="ts" setup>
import { computed } from 'vue'
import { RouteName } from '@/shared/types'
import { AppButton, StatusPanel } from '@/shared/ui'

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
      <AppButton
        v-if="traces > 0"
        :to="{ name: RouteName.SentryTraces }"
        size="lg"
        data-test="sentry-no-exceptions-traces"
      >
        Open traces
      </AppButton>
      <AppButton
        v-if="logs > 0"
        :to="{ name: RouteName.SentryLogs }"
        size="lg"
        data-test="sentry-no-exceptions-logs"
      >
        Open logs
      </AppButton>
    </div>
  </StatusPanel>
</template>

<style lang="scss" scoped>
.sentry-no-exc__links {
  @apply flex flex-wrap justify-center gap-2;
}
</style>
