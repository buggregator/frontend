<script lang="ts" setup>
import { computed, ref } from 'vue'
import { EventNote } from '@/shared/ui'
import { RAY_VISIBLE_FRAMES, visibleRayFrames } from '../../lib/ray-frames'
import type { RayContentException } from '../../types'
import { RayBox } from '../ray-box'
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
  <div class="grid gap-2">
    <EventNote
      icon="error"
      tone="err"
    >
      <b>{{ exception.class }}</b>
      <p class="ray-exception__message">
        {{ exception.message }}
      </p>
    </EventNote>

    <RayBox v-if="frames.length">
      <RayFile
        v-for="(file, i) in shownFrames"
        :key="i"
        :file="file"
        :is-open="i === 0"
      />
    </RayBox>

    <button
      v-if="canToggle"
      type="button"
      class="ray-more"
      data-test="ray-exception-toggle"
      :aria-expanded="showAll"
      @click.stop="showAll = !showAll"
    >
      {{ showAll ? `Show first ${maxFrames} frames` : `Show all ${frames.length} frames` }}
    </button>
  </div>
</template>

<style lang="scss" scoped>
@use '../ray-more' as *;

.ray-exception__message {
  white-space: pre-wrap;
}
</style>
