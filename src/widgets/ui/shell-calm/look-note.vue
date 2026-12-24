<script lang="ts" setup>
import { AppButton } from '@/shared/ui'

// For a person who got this look with an update and did not choose it.
const emit = defineEmits<{ back: []; keep: [] }>()
</script>

<template>
  <section
    class="look-note"
    aria-label="New look"
    data-test="look-note"
  >
    <p class="look-note__text">
      <b>Buggregator has a new look.</b> Pages and data are the same. You can change it any time in Settings, Appearance.
    </p>
    <div class="look-note__acts">
      <AppButton @click="emit('back')">
        Back to the classic look
      </AppButton>
      <AppButton
        variant="primary"
        @click="emit('keep')"
      >
        Keep it
      </AppButton>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.look-note {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 0 16px 10px;
  padding: 8px 8px 8px 14px;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  color: var(--text-2);
  font-size: 13px;

  b {
    color: var(--text);
    font-weight: 600;
  }
}

.look-note__text {
  flex: 1 1 18rem;
  min-width: 0;
}

.look-note__acts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
