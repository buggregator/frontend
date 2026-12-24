<script lang="ts" setup>
import { JsonTreeView, SectionCard } from '@/shared/ui'
import type { Sentry } from '../../types'

defineProps<{ extra: Sentry['extra'] }>()
</script>

<template>
  <SectionCard title="Extra">
    <JsonTreeView :value="extra" />
  </SectionCard>
</template>
