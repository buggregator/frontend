<script lang="ts" setup>
import { usePageSide, type SideName } from '../../lib/shell'

// A part of a page that a shell may take beside the page: its own list, or
// what is opened from it. Without such a shell it stays in its place.
const props = withDefaults(defineProps<{ name?: SideName }>(), { name: 'list' })
const { isOn, place, use } = usePageSide(props.name)
use()
</script>

<template>
  <slot v-if="!isOn" />
  <Teleport
    v-else-if="place"
    :to="place"
  >
    <slot />
  </Teleport>
</template>
