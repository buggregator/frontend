<script lang="ts" setup>
// A message on a card and what stands beside it: its code, its files, «Show
// more». On a narrow card these go under the message.
type Props = {
  // As wide as the message is, not a column.
  hugs?: boolean
  // Something is hidden, or was until «Show more».
  hasMore: boolean
  isOpen: boolean
  moreLabel?: string
}

withDefaults(defineProps<Props>(), { hugs: false, moreLabel: 'Show more' })
defineEmits<{ toggle: [] }>()
</script>

<template>
  <div
    class="message-frame"
    :class="{ 'message-frame--hugs': hugs }"
  >
    <slot />
    <div class="message-frame__side">
      <slot name="side" />
      <button
        v-if="hasMore"
        type="button"
        class="message-frame__more"
        :aria-expanded="isOpen"
        @click="$emit('toggle')"
      >
        {{ isOpen ? 'Show less' : moreLabel }}
      </button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.message-frame {
  display: grid;
  grid-template-columns: minmax(0, 640px) minmax(0, 300px);
  align-items: end;
  gap: 10px 18px;
  margin-top: 5px;
}

.message-frame--hugs {
  grid-template-columns: minmax(0, max-content) minmax(0, 280px);
}

.message-frame__side {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;

  &:empty {
    display: none;
  }
}

.message-frame__more {
  min-height: 24px;
  border-radius: 4px;
  color: var(--link);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

@container card (max-width: 700px) {
  .message-frame,
  .message-frame--hugs {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 0;
  }

  .message-frame__side {
    flex-flow: row wrap;
    align-items: center;
    gap: 6px 10px;
  }

  .message-frame__more {
    min-height: 40px;
  }
}
</style>
