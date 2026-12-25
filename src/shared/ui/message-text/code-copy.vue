<script lang="ts" setup>
import { toRef } from 'vue'
import { useCopyCode } from '../code-snippet/use-copy-code'
import { IconSvg } from '../icon-svg'

// The code of a message, big, copied by one press.
const props = defineProps<{ code: string }>()

const { state, copy } = useCopyCode(toRef(props, 'code'))
const ICONS = { idle: 'copy', copied: 'check', failed: 'alert' } as const
const SAID = { idle: '', copied: 'Copied', failed: 'Copy failed' }
</script>

<template>
  <button
    type="button"
    class="code-copy"
    title="Copy the code"
    :aria-label="`Copy the code ${code}`"
    @click="copy"
  >
    <b class="code-copy__value">{{ code }}</b>
    <IconSvg
      class="code-copy__icon"
      :name="ICONS[state]"
    />
  </button>
  <span
    class="sr-only"
    aria-live="polite"
  >{{ SAID[state] }}</span>
</template>

<style lang="scss" scoped>
.code-copy {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 34px;
  padding: 0 10px 0 12px;
  border-radius: 8px;
  background: var(--field);
  box-shadow: inset 0 0 0 1px var(--line);
  color: var(--text);

  &:hover {
    background: var(--field-hover);
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.code-copy__value {
  @apply font-mono;

  font-size: 17px;
  font-weight: 500;
  letter-spacing: 0.06em;
  line-height: 1;
}

.code-copy__icon {
  width: 15px;
  height: 15px;
  color: var(--link);
}

@container card (max-width: 700px) {
  .code-copy {
    height: 40px;
  }
}
</style>
