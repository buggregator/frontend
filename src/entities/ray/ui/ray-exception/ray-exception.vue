<script lang="ts" setup>
import { computed, ref } from 'vue'
import { RAY_VISIBLE_FRAMES, visibleRayFrames } from '../../lib/ray-frames'
import type { RayContentException } from '../../types'
import { RayFile } from '../ray-file'

type Props = {
  exception: RayContentException
  maxFrames?: number
}

const props = withDefaults(defineProps<Props>(), {
  maxFrames: RAY_VISIBLE_FRAMES
})

const showAll = ref(false)

// Ray sends the frames innermost first: frames[0] is the throwing line.
const frames = computed(() => props.exception.frames || [])
const shownFrames = computed(() => visibleRayFrames(frames.value, props.maxFrames, showAll.value))
const canToggle = computed(() => props.maxFrames > 0 && frames.value.length > props.maxFrames)
</script>

<template>
  <div class="ray-exception">
    <header class="ray-exception__header">
      <h3 class="ray-exception__title">
        {{ exception.class }}
      </h3>

      <pre class="ray-exception__message">{{ exception.message }}</pre>
    </header>

    <div class="ray-exception__files">
      <RayFile
        v-for="(file, i) in shownFrames"
        :key="i"
        :file="file"
        :is-open="i === 0"
      />
    </div>

    <button
      v-if="canToggle"
      type="button"
      class="ray-exception__toggle"
      data-test="ray-exception-toggle"
      :aria-expanded="showAll"
      @click.stop="showAll = !showAll"
    >
      {{ showAll ? `Show first ${maxFrames} frames` : `Show all ${frames.length} frames` }}
    </button>
  </div>
</template>

<style lang="scss" scoped>
.ray-exception {
  @apply flex flex-col rounded overflow-hidden;
  @apply border border-gray-200 dark:border-gray-700;
}

.ray-exception__header {
  @apply bg-gray-50 dark:bg-gray-900 p-3;
}

.ray-exception__title {
  @apply mb-2 font-semibold text-sm;
}

.ray-exception__message {
  @apply text-xs break-words whitespace-pre-wrap;
  @apply p-2 rounded font-mono;
  @apply bg-gray-100 dark:bg-gray-800;
  @apply text-gray-600 dark:text-gray-300;
}

.ray-exception__files {
  @apply flex flex-col;
  @apply border-t border-gray-200 dark:border-gray-700;
}

.ray-exception__toggle {
  @apply py-2 px-3 text-xs text-left font-medium;
  @apply border-t border-gray-200 dark:border-gray-700;
  @apply text-blue-600 dark:text-blue-400 hover:bg-gray-50 dark:hover:bg-gray-800;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500;
}
</style>
