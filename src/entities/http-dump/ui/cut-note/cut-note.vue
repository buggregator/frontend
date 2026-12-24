<script lang="ts" setup>
import { IconSvg } from '@/shared/ui'
// A line over a part of a request Trap cut (frontend#422).
defineProps<{ text: string }>()
</script>

<template>
  <p
    class="cut-note"
    role="note"
  >
    <IconSvg
      name="cut"
      size="sm"
    />
    {{ text }}
  </p>
</template>

<style lang="scss" scoped>
.cut-note {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  background: var(--warn-bg);
  color: var(--warn);
  font-size: 12.5px;
}
</style>
