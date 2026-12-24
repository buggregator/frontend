<script lang="ts" setup>
import { SectionCard } from '@/shared/ui'

// What a payload holds, in a frame; short facts about it under the frame.
defineProps<{ facts?: { name: string; value: unknown }[] }>()
</script>

<template>
  <div class="ray-box">
    <SectionCard flush>
      <slot />
    </SectionCard>
    <p
      v-if="facts?.some((fact) => fact.value)"
      class="ray-box__facts"
    >
      <template
        v-for="fact in facts"
        :key="fact.name"
      >
        <span v-if="fact.value">{{ fact.name }} <b>{{ fact.value }}</b></span>
      </template>
    </p>
  </div>
</template>

<style lang="scss" scoped>
.ray-box {
  min-width: 0;
}

.ray-box__facts {
  @apply font-mono;

  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  margin-top: 6px;
  color: var(--text-3);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;

  b {
    color: var(--text-2);
    font-weight: 500;
  }
}
</style>
