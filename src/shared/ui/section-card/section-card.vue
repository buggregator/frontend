<script lang="ts" setup>
import { BreakableName } from '../breakable-name'

// One block of an event page: a name, how many, what can be done with it.
// `flush`: the content draws its own edges (rows, code, a frame).
type Props = {
  title?: string
  count?: number | null
  flush?: boolean
}

withDefaults(defineProps<Props>(), { title: '', count: null })
</script>

<template>
  <section class="section-card">
    <header
      v-if="title || $slots.actions"
      class="section-card__head"
    >
      <h3 class="section-card__title">
        <BreakableName :name="title" />
      </h3>
      <span
        v-if="count !== null"
        class="section-card__count"
      >{{ count }}</span>
      <slot name="tags" />
      <div
        v-if="$slots.actions"
        class="section-card__actions"
      >
        <slot name="actions" />
      </div>
    </header>
    <div :class="flush ? 'section-card__flush' : 'section-card__body'">
      <slot />
    </div>
  </section>
</template>

<style lang="scss" scoped>
.section-card {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--edge);
  border-radius: var(--card-r);
  background: var(--card);
  color: var(--text);
}

.section-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  min-height: 40px;
  padding: 4px 8px 4px 14px;
}

// The air of a head in two lines: it is in the words, so a head of one line
// stays as tall as it is.
.section-card__title {
  min-width: 0;
  padding-block: 6px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.section-card__count {
  @apply font-mono;

  color: var(--text-3);
  font-size: 11.5px;
}

.section-card__actions {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 29px;
  margin-left: auto;
}

.section-card__body {
  padding: 0 14px 12px;

  &:first-child {
    padding-top: 12px;
  }
}

.section-card__head + .section-card__flush {
  border-top: 1px solid var(--edge);
}

// The card is the frame: code, a tree or a dump in it draws none of its own.
.section-card__flush {
  :deep(.code-snippet),
  :deep(.json-tree-view),
  :deep(.value-dump__html) {
    border: 0;
    border-radius: 0;
    background: var(--code-bg);
  }

  :deep(.json-tree-view) {
    padding: 8px 14px;
  }
}
</style>
