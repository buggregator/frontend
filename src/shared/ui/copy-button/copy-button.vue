<script lang="ts" setup>
import { computed, toRef } from 'vue'
import { AppButton } from '../app-button'
import { useCopyCode } from '../code-snippet/use-copy-code'
import type { IconName } from '../icon-svg'

// Copies a text and says so: with a word («Copy cURL»), or an icon alone in the
// head of a block.
type Props = {
  text: string
  label: string
  icon?: IconName
  iconOnly?: boolean
  // The main action of its place.
  primary?: boolean
  // More about what is copied, for the pointer.
  hint?: string
}

const props = withDefaults(defineProps<Props>(), { icon: 'copy', hint: '' })

const { state, copy } = useCopyCode(toRef(props, 'text'))
const said = computed(
  () => ({ idle: props.label, copied: 'Copied', failed: 'Copy failed' })[state.value]
)
const shownIcon = computed(
  () => ({ idle: props.icon, copied: 'check', failed: 'alert' })[state.value] as IconName
)
</script>

<template>
  <span class="copy-button">
    <AppButton
      :variant="primary ? 'primary' : iconOnly ? 'quiet' : 'plain'"
      :icon="shownIcon"
      :icon-only="iconOnly"
      :label="said"
      :title="hint || (iconOnly ? said : undefined)"
      @click="copy"
    />
    <span
      class="sr-only"
      aria-live="polite"
    >{{ state === 'idle' ? '' : said }}</span>
  </span>
</template>

<style lang="scss" scoped>
.copy-button {
  position: relative;
  display: inline-flex;
}
</style>
