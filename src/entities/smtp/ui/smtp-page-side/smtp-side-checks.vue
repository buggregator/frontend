<script lang="ts" setup>
import { SectionCard } from '@/shared/ui'
import { SmtpInsights, type InsightGroup } from '../smtp-insights'

defineProps<{ groups: InsightGroup[] }>()
</script>

<template>
  <SectionCard
    title="Checks"
    flush
  >
    <SmtpInsights :groups="groups" />
  </SectionCard>
</template>
