<script lang="ts" setup>
import { EventNote } from '@/shared/ui'

defineProps<{ text: string }>()
</script>

<template>
  <EventNote
    icon="bell"
    data-test="ray-notify"
  >
    <span class="whitespace-pre-wrap">{{ text }}</span>
  </EventNote>
</template>
