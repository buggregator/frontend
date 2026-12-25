<script lang="ts" setup>
import { AppButton, SwitchField } from '@/shared/ui'
import { useStreamPrefs } from './use-stream-prefs'

// For the line under the list: how the stream behaves.
defineProps<{ noWide?: boolean }>()
const { follow, wide } = useStreamPrefs()
</script>

<template>
  <div class="stream-switches">
    <SwitchField
      v-model="follow"
      small
      label="Follow the newest"
      title="Each new request opens by itself"
    />
    <AppButton
      v-if="!noWide"
      icon="fullscreen"
      icon-only
      variant="quiet"
      size="sm"
      :pressed="wide"
      :label="wide ? 'Beside the open event (W)' : 'Wide list (W)'"
      @click="wide = !wide"
    />
  </div>
</template>

<style lang="scss" scoped>
.stream-switches {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
</style>
