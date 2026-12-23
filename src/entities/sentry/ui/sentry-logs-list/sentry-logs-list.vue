<script lang="ts" setup>
import type { SentryLog } from '../../types'
import SentryLogRow from './sentry-log-row.vue'

// Lines only: the page shows what stands in for them (loading, no match).
// The level filter sits in the Sentry header (#5980); the server applies it.
type Props = { logs: SentryLog[] }

defineProps<Props>()
</script>

<template>
  <div class="logs-list">
    <div class="logs-list__rows">
      <SentryLogRow
        v-for="log in logs"
        :key="log.id"
        :log="log"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.logs-list {
  @apply flex flex-col;
}

.logs-list__rows {
  @apply flex-1 overflow-auto;
}
</style>
