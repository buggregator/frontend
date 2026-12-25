<script lang="ts" setup>
import { useId } from 'vue'
import { AppButton } from '@/shared/ui'

// The opened metric in place of the wall, where the names stand beside it.
// The page is not covered, so the focus stays where the person has it.
defineProps<{ title: string }>()
const emit = defineEmits<{ closed: [] }>()
const titleId = useId()
</script>

<template>
  <section
    class="metric-place"
    :aria-labelledby="titleId"
    @keydown.esc="emit('closed')"
  >
    <header class="metric-place__head">
      <h2
        :id="titleId"
        class="metric-place__title"
      >
        {{ title }}
      </h2>
      <AppButton
        icon="times"
        icon-only
        label="Close"
        @click="emit('closed')"
      />
    </header>
    <slot />
  </section>
</template>

<style lang="scss" scoped>
.metric-place {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 1100px;
  padding: 12px 18px 24px;
}

.metric-place__head {
  display: flex;
  gap: 8px;
  align-items: center;
}

.metric-place__title {
  @apply font-mono;

  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 15px;
  font-weight: 600;
}
</style>
