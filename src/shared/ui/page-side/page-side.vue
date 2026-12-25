<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { usePageSide, type SideName } from '../../lib/shell'

// A part of a page that a shell may take beside the page: its own list, or
// what is opened from it. Without such a shell it stays in its place.
const props = withDefaults(defineProps<{ name?: SideName }>(), { name: 'list' })
const { isOn, place, use } = usePageSide(props.name)
use()

// Moved, not drawn anew, when the window gets narrow or wide: what is typed in
// it stays, and the focus has where to return.
const isBeside = computed(() => isOn.value && !!place.value)
const isDrawn = ref(false)
watch(
  () => !isOn.value || isBeside.value,
  (is) => (isDrawn.value ||= is),
  { immediate: true }
)
</script>

<template>
  <Teleport
    v-if="isDrawn"
    :to="place"
    :disabled="!isBeside"
  >
    <slot />
  </Teleport>
</template>
