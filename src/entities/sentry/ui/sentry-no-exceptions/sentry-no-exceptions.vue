<script lang="ts" setup>
import { computed } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { RouteName } from '@/shared/types'
import { AppButton, StatusPanel } from '@/shared/ui'

// The Exceptions tab when no exception came but traces or logs did (#9237):
// say what arrived and where it is, not «Send your first exception».
const props = defineProps<{ traces: number; logs: number }>()


const arrived = computed(() =>
  [
    props.traces > 0 ? plainCountOf(props.traces, 'trace') : '',
    props.logs > 0 ? plainCountOf(props.logs, 'log') : ''
  ]
    .filter(Boolean)
    .join(', ')
)
</script>

<template>
  <StatusPanel
    title="No errors yet"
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
