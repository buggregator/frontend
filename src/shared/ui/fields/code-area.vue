<script lang="ts" setup>
import { computed } from 'vue'

// Code that is typed: a text area with the numbers of its lines, one of them
// marked. No editor library: Tab goes on to the next field, as everywhere.
type Props = {
  label: string
  // The line with a mistake; `describedBy` is where it is told.
  badLine?: number | null
  describedBy?: string
  invalid?: boolean
}
const props = withDefaults(defineProps<Props>(), { badLine: null, describedBy: undefined })
const model = defineModel<string>({ default: '' })

const lines = computed(() => model.value.split('\n').length)
</script>

<template>
  <div class="code-area">
    <div
      class="code-area__numbers"
      aria-hidden="true"
    >
      <span
        v-for="n in lines"
        :key="n"
        :class="{ 'code-area__bad': n === props.badLine }"
      >{{ n }}</span>
    </div>
    <textarea
      v-model="model"
      class="code-area__text"
      :rows="lines"
      :aria-label="label"
      :aria-invalid="invalid || undefined"
      :aria-describedby="describedBy"
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      wrap="off"
    />
  </div>
</template>

<style lang="scss" scoped>
// The box scrolls, not the text area: the numbers stay beside their lines.
.code-area {
  @apply font-mono;

  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  max-height: var(--code-area-h, 20rem);
  overflow: auto;
  border: 1px solid var(--f-line, var(--line));
  border-radius: 6px;
  background: var(--code-bg);
  color: var(--code-text);
  font-size: 12.5px;
  font-variant-ligatures: none;
  line-height: 20px;

  &:focus-within {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
}

.code-area__numbers {
  display: flex;
  flex-direction: column;
  padding: 8px 0;
  border-right: 1px solid var(--edge);
  color: var(--text-3);
  text-align: right;
  user-select: none;

  span {
    min-width: 40px;
    padding-inline: 10px;
  }
}

.code-area__bad {
  background: var(--err-bg);
  color: var(--err);
  font-weight: 600;
}

.code-area__text {
  display: block;
  width: 100%;
  padding: 8px 12px;
  overflow: auto hidden;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: inherit;
  white-space: pre;
  resize: none;

  &:focus {
    outline: none;
  }
}

// iOS zooms into a field of smaller text.
@media (max-width: 639px) {
  .code-area {
    font-size: 16px;
    line-height: 24px;
  }
}
</style>
