<script lang="ts" setup>
import { EventNote } from '@/shared/ui'
import type { RayContentApplicationLog } from '../../types'

defineProps<{ content: RayContentApplicationLog }>()
</script>

<template>
  <EventNote icon="logs">
    <span class="whitespace-pre-wrap">{{ content.value }}</span>
  </EventNote>
</template>
