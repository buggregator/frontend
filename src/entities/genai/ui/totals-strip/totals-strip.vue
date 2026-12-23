<script lang="ts" setup>
import { computed } from 'vue'
import { formatCost, formatMs, formatTokenSums } from '../../lib'
import type { GenAIPercentiles, GenAITotals } from '../../types'

// The totals of the calls on screen. What a sum leaves out (calls without a
// price or token counts) stands next to it. Default slot: a control on the right.
type Props = { total: GenAITotals; compact?: boolean }

const props = defineProps<Props>()

type Cell = { id: string; label: string; value: string; note?: string; grow?: boolean }

const range = (p: GenAIPercentiles) => `${formatMs(p.p50)} / ${formatMs(p.p95)}`
const calls = (n: number) => `${n} ${n === 1 ? 'call' : 'calls'}`

const cells = computed<Cell[]>(() => {
  const t = props.total
  const all: Cell[] = [
    {
      id: 'calls',
      label: 'Calls',
      value: t.calls.toLocaleString('en-US'),
      note: props.compact && t.errors ? `· ${t.errors} failed` : ''
    },
    {
      id: 'errors',
      label: 'Errors',
      value: t.errors.toLocaleString('en-US'),
      note: t.errors ? `${Math.round((100 * t.errors) / t.calls)}%` : ''
    },
    {
      id: 'tokens',
      label: 'Tokens in / out',
      value: formatTokenSums(t),
      note: t.untokened_calls ? `· ${t.untokened_calls} not reported` : ''
    },
    {
      id: 'cost',
      label: 'Cost (estimate)',
      value: formatCost(t.cost_usd),
      note: t.unpriced_calls ? `+ ${calls(t.unpriced_calls)} without price` : '',
      grow: true
    },
    { id: 'duration', label: 'Duration p50 / p95', value: range(t.duration_ms) },
    { id: 'ttft', label: 'First token p50 / p95', value: range(t.ttft_ms) }
  ]
  return props.compact ? all.filter((c) => ['calls', 'cost', 'duration'].includes(c.id)) : all
})
</script>

<template>
  <div class="totals-strip">
    <!-- On a phone the cells scroll sideways: reachable by keyboard. -->
    <dl
      class="totals-strip__cells"
      tabindex="0"
      aria-label="Totals of the calls shown"
    >
      <div
        v-for="cell in cells"
        :key="cell.id"
        class="totals-strip__cell"
        :class="{ 'totals-strip__cell--grow': cell.grow }"
        :data-test="`genai-total-${cell.id}`"
      >
        <dt>{{ cell.label }}</dt>
        <dd>{{ cell.value }}<small v-if="cell.note">{{ cell.note }}</small></dd>
      </div>
    </dl>
    <div
      v-if="$slots.default"
      class="totals-strip__side"
    >
      <slot />
    </div>
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.totals-strip {
  @include g.tokens;

  display: flex;
  align-items: stretch;
  border: 1px solid var(--g-line);
  border-radius: 6px;
}

.totals-strip__cells {
  @include g.focus;

  display: flex;
  flex: 1;
  min-width: 0;
  overflow-x: auto;

  // From a tablet on a second line, so that no number is out of sight.
  @media (min-width: 640px) {
    flex-wrap: wrap;
    overflow: hidden;
  }
}

.totals-strip__cell {
  flex: none;
  padding: 8px 14px;

  // Every cell has a line on its left; the first of a row has it cut off.
  margin-left: -1px;
  border-left: 1px solid var(--g-line);

  dt {
    @include g.caps;

    white-space: nowrap;
  }

  dd {
    @include g.mono(15px);

    color: var(--g-strong);
    font-weight: 500;
    white-space: nowrap;
  }

  small {
    margin-left: 6px;
    font-size: 12px;
    font-weight: 400;
    color: var(--g-muted);
  }
}

.totals-strip__cell--grow {
  flex: 1 0 auto;
}

.totals-strip__side {
  display: flex;
  align-items: center;
  padding: 0 12px;
}
</style>
