<script lang="ts" setup>
import { SkeletonLoader, StatusPanel } from '@/shared/ui'
import type { XdebugTraceSummary } from '../../types'
import { TraceSummary } from '../trace-summary'

defineProps<{ summary: XdebugTraceSummary | null; error: string; retry: () => void }>()
</script>

<template>
  <StatusPanel
    v-if="error"
    tone="error"
    title="Could not load the summary"
    :text="error"
    action-label="Try again"
    @action="retry"
  />
  <SkeletonLoader
    v-else-if="!summary"
    variant="text"
  />
  <TraceSummary
    v-else
    :summary="summary"
  />
</template>
