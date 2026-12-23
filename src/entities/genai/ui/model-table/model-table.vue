<script lang="ts" setup>
import { computed, ref } from 'vue'
import { formatCost, formatMs, formatTokenSums } from '../../lib'
import type { GenAIModelTotals } from '../../types'
import { ProviderGlyph } from '../provider-glyph'

// The totals by model, the most expensive first. A model's name filters by it.
const props = defineProps<{ models: GenAIModelTotals[] }>()
const emit = defineEmits<{ pick: [model: string] }>()

const FIRST = 4
const isAll = ref(false)
const shown = computed(() => (isAll.value ? props.models : props.models.slice(0, FIRST)))
const hidden = computed(() => props.models.length - shown.value.length)
const maxCost = computed(() => Math.max(0, ...props.models.map((m) => m.cost_usd ?? 0)) || 1)
</script>

<template>
  <div class="model-table">
    <table>
      <caption class="sr-only">
        Totals by model
      </caption>
      <colgroup>
        <col style="width: 18%">
        <col
          class="model-table__provider"
          style="width: 11%"
        >
        <col style="width: 8%">
        <col style="width: 9%">
        <col style="width: 20%">
        <col style="width: 19%">
        <col style="width: 15%">
      </colgroup>
      <thead>
        <tr>
          <th scope="col">
            Model
          </th>
          <th
            scope="col"
            class="model-table__provider"
          >
            Provider
          </th>
          <th
            scope="col"
            class="model-table__number"
          >
            Calls
          </th>
          <th
            scope="col"
            class="model-table__number"
          >
            Errors
          </th>
          <th
            scope="col"
            class="model-table__number"
          >
            Tokens in / out
          </th>
          <th scope="col">
            Cost (est.)
          </th>
          <th
            scope="col"
            class="model-table__number"
          >
            Duration p50 / p95
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="m in shown"
          :key="`${m.provider}|${m.model}`"
        >
          <td>
            <button
              type="button"
              class="model-table__model"
              :title="`Only calls of ${m.model}`"
              @click="emit('pick', m.model)"
            >
              <ProviderGlyph :provider="m.provider" />
              <span>{{ m.model }}</span>
            </button>
            <small class="model-table__under">{{ m.provider }}</small>
          </td>
          <td class="model-table__provider model-table__muted">
            {{ m.provider }}
          </td>
          <td class="model-table__number">
            {{ m.calls }}
          </td>
          <td class="model-table__number">
            {{ m.errors }}
          </td>
          <td
            class="model-table__number model-table__tokens"
            data-test="genai-model-tokens"
          >
            <span class="whitespace-nowrap">{{ formatTokenSums(m) }}</span>{{ ' ' }}
            <small
              v-if="m.untokened_calls && m.untokened_calls < m.calls"
            >+ {{ m.untokened_calls }} not reported</small>
          </td>
          <td class="model-table__cost">
            <span
              v-if="m.cost_usd !== null"
              class="model-table__bar"
              :style="{ width: `${Math.round((40 * m.cost_usd) / maxCost)}px` }"
              aria-hidden="true"
            /><span class="whitespace-nowrap">{{ formatCost(m.cost_usd) }}</span>{{ ' ' }}
            <small
              v-if="m.unpriced_calls && m.cost_usd !== null"
            >+ {{ m.unpriced_calls }} without price</small>
          </td>
          <td class="model-table__number">
            {{ formatMs(m.duration_ms.p50) }} / {{ formatMs(m.duration_ms.p95) }}
          </td>
        </tr>
      </tbody>
    </table>
    <button
      v-if="hidden > 0"
      type="button"
      class="model-table__more"
      data-test="genai-more-models"
      @click="isAll = true"
    >
      Show {{ hidden }} more {{ hidden === 1 ? 'model' : 'models' }}
    </button>
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.model-table {
  @include g.tokens;

  border: 1px solid var(--g-line);
  border-radius: 6px;
  overflow: hidden;

  table {
    @include g.table;
  }

  th,
  td {
    padding: 5px 10px;
  }
}

.model-table table th {
  white-space: normal;
}

.model-table__under {
  display: none;
  color: var(--g-muted);
}

// A tablet: the provider stands under its model.
@media (max-width: 1023px) {
  .model-table .model-table__provider {
    display: none;
  }

  .model-table table th,
  .model-table table td {
    padding-inline: 6px;
  }

  .model-table__under {
    display: block;
  }
}

.model-table__model {
  @include g.focus(-1px);

  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  font-weight: 600;
  color: var(--g-strong);

  &:hover span {
    text-decoration: underline;
  }

  span {
    @include g.ellipsis;
  }
}

.model-table__muted {
  color: var(--g-muted);
}

.model-table__number,
.model-table__cost {
  @include g.mono;

  white-space: nowrap;
}

.model-table .model-table__number {
  text-align: right;
}

.model-table .model-table__tokens,
.model-table .model-table__cost {
  // The note goes under the number when the column is narrow.
  white-space: normal;

  small {
    display: inline-block;
  }
}

.model-table__number small,
.model-table__cost small {
  color: var(--g-muted);
}

.model-table__bar {
  display: inline-block;
  height: 6px;
  margin-right: 6px;
  border-radius: 1px;
  background: var(--g-faint);
  vertical-align: middle;
}

.model-table__more {
  @include g.focus(-2px);

  display: block;
  width: 100%;
  padding: 6px 10px;
  border-top: 1px solid var(--g-line);
  color: var(--g-accent);
  font-size: 12px;
  text-align: left;
}
</style>
