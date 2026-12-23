<script lang="ts" setup>
import { computed } from 'vue'
import { costReason, formatCost, formatTokens, tokenParts } from '../../lib'
import type { GenAICall } from '../../types'
import { GenaiLabel } from '../genai-label'

// Where a call's tokens went, and what they cost. The parts are inside the
// totals; each has a pattern and its number in the legend.
const props = defineProps<{ call: GenAICall }>()

const groups = computed(() => tokenParts(props.call).filter((g) => g.total !== null))
const reason = computed(() => costReason(props.call))
const notReported = computed(() => {
  const who = props.call.source === 'span' ? 'the SDK in this span' : 'the provider'
  return `Not reported by ${who}${props.call.error ? ': the call failed before an answer' : ''}.`
})
</script>

<template>
  <section
    class="token-breakdown"
    aria-label="Tokens and cost"
  >
    <div class="token-breakdown__tokens">
      <p v-if="!groups.length">
        {{ notReported }}
      </p>
      <div
        v-for="group in groups"
        :key="group.id"
      >
        <p class="token-breakdown__head">
          {{ group.label }} <b>{{ formatTokens(group.total) }}</b>
        </p>
        <div
          class="token-breakdown__bar"
          aria-hidden="true"
        >
          <i
            v-for="part in group.parts"
            :key="part.id"
            :class="`token-breakdown__part--${part.id}`"
            :style="{ width: `${part.percent}%` }"
          />
        </div>
        <ul class="token-breakdown__legend">
          <li
            v-for="part in group.parts"
            :key="part.id"
          >
            <i
              :class="`token-breakdown__part--${part.id}`"
              aria-hidden="true"
            />{{ part.label }} <b>{{ formatTokens(part.tokens) }}</b>
          </li>
        </ul>
      </div>
    </div>

    <div class="token-breakdown__cost">
      <p>Cost</p>
      <p class="token-breakdown__price">
        {{ formatCost(call.cost_usd) }}
      </p>
      <p v-if="reason">
        <GenaiLabel tone="warn">
          price unknown
        </GenaiLabel> {{ reason }}.
      </p>
      <p v-else>
        Estimate from the price list, cache reads and writes at their own rates.
      </p>
    </div>
  </section>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.token-breakdown {
  @include g.tokens;

  display: grid;
  grid-template-columns: minmax(0, 1fr) 150px;
  gap: 14px;
  padding: 12px;
  border: 1px solid var(--g-line);
  border-radius: 6px;
  color: var(--g-muted);
  font-size: 12px;

  b {
    @include g.mono;

    font-weight: 500;
    color: var(--g-strong);
  }

  @media (max-width: 479px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.token-breakdown__tokens {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.token-breakdown__head {
  margin-bottom: 4px;

  b {
    margin-left: 6px;
    font-size: 13px;
    font-weight: 600;
  }
}

.token-breakdown__bar {
  display: flex;
  height: 10px;
  border: 1px solid var(--g-line);
  border-radius: 2px;
  background: var(--g-track);
  overflow: hidden;
}

.token-breakdown__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 4px;

  li {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }

  i {
    width: 12px;
    height: 10px;
    border: 1px solid var(--g-line-2);
    border-radius: 2px;
  }
}

.token-breakdown__part--new {
  background: var(--g-llm);
}

.token-breakdown__part--cache-read {
  background: repeating-linear-gradient(135deg, var(--g-llm) 0 2px, transparent 2px 5px);
}

.token-breakdown__part--cache-write {
  background: radial-gradient(var(--g-llm) 1px, transparent 1.4px) 0 0 / 4px 4px;
}

.token-breakdown__part--answer {
  background: var(--g-out);
}

.token-breakdown__part--reasoning {
  background: repeating-linear-gradient(135deg, var(--g-out) 0 2px, transparent 2px 5px);
}

.token-breakdown__price {
  @include g.mono(17px);

  font-weight: 600;
  color: var(--g-strong);
}
</style>
