<script lang="ts" setup>
import { computed } from 'vue'
import { CodeLines } from '@/shared/ui'

// The line of a file an error names, and its neighbours.
const props = defineProps<{ source: string; line: number }>()

const lines = computed(() =>
  props.source
    .split('\n')
    .map((text, i) => ({ number: i + 1, text }))
    .filter(({ number }) => Math.abs(number - props.line) <= 1)
)
</script>

<template>
  <figure
    v-if="lines.some((l) => l.number === line)"
    class="plugin-excerpt"
  >
    <figcaption class="sr-only">
      The place in the file: line {{ line }}
    </figcaption>
    <CodeLines
      :lines="lines"
      :active="line"
      language="lua"
    />
  </figure>
</template>

<style lang="scss" scoped>
.plugin-excerpt {
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: 6px;
}
</style>
