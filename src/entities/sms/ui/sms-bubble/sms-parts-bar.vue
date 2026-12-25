<script lang="ts" setup>
import { computed } from 'vue'
import type { SmsParts } from '../../lib/sms-parts'

// How many SMS one text is paid as: a full block each, the last as full as it is.
const props = defineProps<{ count: SmsParts }>()

const MAX_BLOCKS = 12
const blocks = computed(() => {
  const { parts, perPart, left } = props.count
  const last = Math.round((1 - left / perPart) * 100)
  return Array.from({ length: Math.min(parts, MAX_BLOCKS) }, (_, i) => (i === parts - 1 ? last : 100))
})
</script>

<template>
  <p class="sms-parts-bar">
    <span
      class="sms-parts-bar__blocks"
      aria-hidden="true"
    >
      <span
        v-for="(full, i) in blocks"
        :key="i"
        class="sms-parts-bar__block"
        :style="{ '--full': `${full}%` }"
      />
    </span>
    {{ count.parts }} parts, {{ count.characters }} characters{{ count.unicode ? ', Unicode' : '' }}
  </p>
</template>

<style lang="scss" scoped>
.sms-parts-bar {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--text-3);
  font-size: 12px;
}

.sms-parts-bar__blocks {
  display: flex;
  flex: none;
  gap: 2px;
}

.sms-parts-bar__block {
  --fill: color-mix(in srgb, var(--type-sms) 80%, var(--text-3));

  width: 14px;
  height: 6px;
  border-radius: 2px;
  background: linear-gradient(90deg, var(--fill) var(--full), var(--line) var(--full));
}
</style>
