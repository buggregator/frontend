<script lang="ts" setup>
import { computed, ref } from 'vue'

// The edge between the list and the detail: the pointer moves it, the arrows
// do, a double click gives the first width back.
const props = defineProps<{ min: number; max: number; first: number }>()
const width = defineModel<number>({ required: true })

const STEP = 20
const isMoving = ref(false)
const set = (value: number) => {
  width.value = Math.round(Math.max(props.min, Math.min(props.max, value)))
}
const start = { x: 0, width: 0 }
const onDown = (e: PointerEvent) => {
  if (e.button !== 0) return
  Object.assign(start, { x: e.clientX, width: width.value })
  isMoving.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const onMove = (e: PointerEvent) => {
  if (isMoving.value) set(start.width + e.clientX - start.x)
}
const KEYS = computed<Record<string, number>>(() => ({
  ArrowLeft: width.value - STEP,
  ArrowRight: width.value + STEP,
  Home: props.min,
  End: props.max
}))
const onKeydown = (e: KeyboardEvent) => {
  if (!(e.key in KEYS.value)) return
  e.preventDefault()
  set(KEYS.value[e.key])
}
</script>

<template>
  <div
    class="desk-split"
    :class="{ 'desk-split--on': isMoving }"
    role="separator"
    aria-orientation="vertical"
    aria-label="Width of the list"
    aria-controls="desk-list"
    :aria-valuenow="width"
    :aria-valuemin="min"
    :aria-valuemax="max"
    tabindex="0"
    title="Drag to change the width, double click to reset"
    data-test="desk-split"
    @pointerdown.prevent="onDown"
    @pointermove="onMove"
    @pointerup="isMoving = false"
    @pointercancel="isMoving = false"
    @dblclick="set(first)"
    @keydown="onKeydown"
  />
</template>

<style lang="scss">
.desk-split {
  position: relative;
  flex: none;
  width: 8px;
  cursor: col-resize;
  touch-action: none;

  &::after {
    position: absolute;
    inset: 14px 3px;
    border-radius: 2px;
    content: '';
  }

  &:hover::after,
  &--on::after {
    background: var(--line-strong);
  }

  &:focus-visible {
    outline: none;

    &::after {
      background: var(--focus);
    }
  }
}
</style>
