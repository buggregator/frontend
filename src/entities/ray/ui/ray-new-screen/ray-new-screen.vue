<script lang="ts" setup>
defineProps<{ name?: string }>()
</script>

<template>
  <div
    class="ray-new-screen"
    data-test="ray-new-screen"
    role="separator"
    :aria-label="name ? `New screen: ${name}` : 'New screen'"
  >
    <span v-if="name">{{ name }}</span>
  </div>
</template>

<style lang="scss" scoped>
.ray-new-screen {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 20px;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;

  &::before,
  &::after {
    content: '';
    flex: 1;
    min-width: 24px;
    border-top: 2px dotted var(--text-3);
  }

  &:empty {
    gap: 0;
  }
}
</style>
