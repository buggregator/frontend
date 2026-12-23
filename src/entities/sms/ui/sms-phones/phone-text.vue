<script lang="ts" setup>
import { computed } from 'vue'
import { inOneRun } from '../../lib/phone'

// The text of an SMS in a notification or a list row: so many lines, then «…».
type Props = {
  text: string
  lines: number
}

const props = defineProps<Props>()

const shown = computed(() => inOneRun(props.text))
</script>

<template>
  <span
    class="phone-text"
    :style="{ '-webkit-line-clamp': lines }"
  >{{ shown }}</span>
</template>

<style lang="scss" scoped>
.phone-text {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
}
</style>
