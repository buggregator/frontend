<script lang="ts" setup>
import { EventNote } from '@/shared/ui'

// The note over a trace view that points at one finding: an overrun service
// (#6533 A) or an N+1 query (#6715). One look for every such hint.

type Props = { actionLabel?: string }

const props = withDefaults(defineProps<Props>(), { actionLabel: '' })
const emit = defineEmits<{ action: [] }>()
</script>

<template>
  <EventNote tone="warn">
    <strong class="trace-hint__main"><slot /></strong>
    {{ ' ' }}
    <slot name="detail" />
    {{ ' ' }}
    <button
      v-if="props.actionLabel"
      type="button"
      class="trace-hint__link"
      @click="emit('action')"
    >
      {{ props.actionLabel }}
    </button>
  </EventNote>
</template>

<style lang="scss" scoped>
.trace-hint__main {
  font-weight: 600;
}

.trace-hint__link {
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    border-radius: 2px;
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}
</style>
