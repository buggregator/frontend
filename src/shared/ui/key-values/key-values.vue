<script lang="ts" setup>
import { computed } from 'vue'
import { isSet } from './is-set'
import type { KeyValue } from './types'

// Names and values. Rows with a line between them, or `plain`: a short list for
// the side column. A value that was not sent gets no row.
type Props = {
  rows: KeyValue[]
  plain?: boolean
}

const props = defineProps<Props>()

const shown = computed(() => props.rows.filter(isSet))
const textOf = (value: unknown) => (typeof value === 'object' ? JSON.stringify(value) : String(value))
</script>

<template>
  <dl :class="plain ? 'key-values key-values--plain' : 'key-values'">
    <div
      v-for="(row, i) in shown"
      :key="`${i}:${row.label}`"
      class="key-values__row"
    >
      <dt class="key-values__name">
        {{ row.label }}
      </dt>
      <dd class="key-values__value">
        <slot
          name="value"
          :row="row"
        >
          {{ textOf(row.value) }}
        </slot>
      </dd>
    </div>
  </dl>
</template>

<style lang="scss" scoped>
.key-values {
  container-type: inline-size;
  font-size: 12px;
  line-height: 1.5;
}

.key-values__row {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 0 10px;
  padding: 4px 14px;

  & + & {
    border-top: 1px solid var(--edge);
  }
}

.key-values__name {
  color: var(--text-3);
  overflow-wrap: anywhere;
}

.key-values__value {
  @apply font-mono;

  color: var(--text-2);
  overflow-wrap: anywhere;
}

.key-values--plain {
  font-size: 12.5px;

  .key-values__row {
    grid-template-columns: 92px minmax(0, 1fr);
    padding: 0 0 5px;
    border: 0;

    &:last-child {
      padding-bottom: 0;
    }
  }

  .key-values__value {
    color: var(--text);
    font-family: inherit;
  }
}

@container (max-width: 480px) {
  .key-values__row {
    grid-template-columns: 120px minmax(0, 1fr);
  }
}
</style>
