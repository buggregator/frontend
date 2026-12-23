<script lang="ts" setup>
import type { Caption } from '../../lib/phone-captions'

type Props = {
  lines: Caption[]
}

defineProps<Props>()
</script>

<template>
  <div class="phone-caption">
    <span
      v-for="line in lines"
      :key="line.text"
      :class="line.tone && `phone-caption--${line.tone}`"
    >{{ line.text }}</span>
  </div>
</template>

<style lang="scss" scoped>
.phone-caption {
  display: flex;
  flex-direction: column;
  gap: 2px;
  // Two lines are kept, so the page does not jump when they come.
  min-height: 38px;
  color: var(--sms-muted);
  font-size: 13px;
  line-height: 1.4;
}

.phone-caption--good {
  color: var(--sms-good);
}

.phone-caption--warn {
  color: var(--sms-warn);
}
</style>
