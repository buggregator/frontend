<script lang="ts" setup>
// One section of Settings: a card with its name on top and a row per setting.
// It takes the focus when the list of sections jumps to it.
defineProps<{ id: string; title: string; dim?: boolean }>()
</script>

<template>
  <section
    :id="id"
    class="settings-section"
    :class="{ 'settings-section--dim': dim }"
    :aria-labelledby="`${id}-title`"
    tabindex="-1"
  >
    <h2
      :id="`${id}-title`"
      class="settings-section__title"
    >
      {{ title }}
    </h2>
    <slot />
  </section>
</template>

<style lang="scss" scoped>
.settings-section {
  scroll-margin-top: 16px;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  outline: none;
  background: var(--card);
  color: var(--text);

  @media (max-width: 767px) {
    scroll-margin-top: 56px;
  }
}

.settings-section--dim {
  opacity: 0.4;
}

.settings-section__title {
  padding: 12px 14px 4px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
}
</style>
