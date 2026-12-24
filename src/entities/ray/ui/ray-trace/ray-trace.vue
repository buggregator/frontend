<script lang="ts" setup>
import { computed, ref } from 'vue'
import type { RayFrame } from '../../types'
import { RayBox } from '../ray-box'
import { RayFile } from '../ray-file'

const props = defineProps<{ frames: RayFrame[] }>()

// The steps of the app; those in vendor wait behind a line. A stack of vendor
// alone is shown as it is.
const showAll = ref(false)
const own = computed(() => props.frames.filter((frame) => !frame.vendor_frame))
const hidden = computed(() => (own.value.length ? props.frames.length - own.value.length : 0))
const shown = computed(() => (showAll.value || !hidden.value ? props.frames : own.value))
</script>

<template>
  <div class="grid gap-2">
    <RayBox>
      <RayFile
        v-for="(frame, i) in shown"
        :key="`${i}-${frame.file_name}-${frame.line_number}`"
        :file="frame"
        :is-open="false"
      />
    </RayBox>
    <button
      v-if="hidden"
      type="button"
      class="ray-more"
      :aria-expanded="showAll"
      @click.stop="showAll = !showAll"
    >
      {{ showAll ? 'Hide' : 'Show' }} {{ hidden }} {{ hidden === 1 ? 'step' : 'steps' }} in vendor
    </button>
  </div>
</template>

<style lang="scss" scoped>
@use '../ray-more' as *;
</style>
