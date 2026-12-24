<script lang="ts" setup>
import { CopyButton, EventNote } from '@/shared/ui'
import type { RayContentApplicationLog } from '../../types'

defineProps<{ content: RayContentApplicationLog }>()
</script>

<template>
  <EventNote icon="logs">
    <div class="flex items-start gap-2">
      <span class="min-w-0 flex-1 whitespace-pre-wrap">{{ content.value }}</span>
      <CopyButton
        icon-only
        class="ray-application-log__copy"
        :text="String(content.value ?? '')"
        label="Copy the line"
      />
    </div>
  </EventNote>
</template>

<style lang="scss" scoped>
// No taller than a line of the note; the area to tap stays 44 px on a phone.
.ray-application-log__copy {
  --f-h-phone: 28px;

  margin-block: -4px;
}
</style>
