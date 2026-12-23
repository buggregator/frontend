<script lang="ts" setup>
import { ref } from 'vue'
import { useDialogFocus } from '@/shared/lib/use-dialog-focus'

// The list of calls over the text, where there is no room beside it.
const emit = defineEmits<{ close: [] }>()

const root = ref<HTMLElement | null>(null)
useDialogFocus(root, () => emit('close'))
</script>

<template>
  <aside
    ref="root"
    class="calls-drawer"
    role="dialog"
    aria-modal="true"
    data-test="genai-calls-drawer"
  >
    <slot />
  </aside>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.calls-drawer {
  @include g.drawer;
}
</style>
