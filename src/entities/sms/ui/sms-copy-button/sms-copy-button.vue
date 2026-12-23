<script lang="ts" setup>
import { computed, toRef } from 'vue'
import { IconSvg } from '@/shared/ui'
import { useCopyCode } from '@/shared/ui/code-snippet'

type Props = {
  text: string
  // What is copied, for the button's name: «Copy the text».
  what: string
}

const props = defineProps<Props>()

const { state, copy } = useCopyCode(toRef(props, 'text'))

const LABELS = { idle: 'Copy', copied: 'Copied', failed: 'Not copied' }
const label = computed(() => LABELS[state.value])
</script>

<template>
  <button
    type="button"
    class="sms-copy"
    :aria-label="state === 'idle' ? `Copy ${what}` : label"
    @click="copy"
  >
    <IconSvg
      :name="state === 'copied' ? 'check' : 'copy'"
      size="xs"
    />
    <span aria-live="polite">{{ label }}</span>
  </button>
</template>

<style lang="scss" scoped>
@use '../sms-tokens' as sms;

.sms-copy {
  @include sms.button;
}
</style>
