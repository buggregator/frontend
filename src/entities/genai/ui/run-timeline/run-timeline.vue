<script lang="ts" setup>
import { computed } from 'vue'
import { axisTicks, callOutcome, formatMs, modelName, type Run } from '../../lib'
import type { GenAICall } from '../../types'
import { GenaiCost } from '../genai-cost'
import { GenaiLabel } from '../genai-label'
import { ProviderGlyph } from '../provider-glyph'

// The calls of a run and the tools between them on one time line. Tools only
// as the app measured them (its spans): a gap between calls is no measurement.
type Props = { run: Run; selectedId?: string }

const props = withDefaults(defineProps<Props>(), { selectedId: '' })
const emit = defineEmits<{ select: [call: GenAICall] }>()

const ticks = computed(() => axisTicks(props.run.wallMs, 4))
const hasTools = computed(() => props.run.steps.some((s) => s.kind === 'tool'))
const hasErrors = computed(() => props.run.calls.some((c) => c.error))
</script>

<template>
  <div class="run-timeline">
    <div class="run-timeline__box">
      <div
        class="run-timeline__row run-timeline__row--head"
        aria-hidden="true"
      >
        <span>#</span>
        <span>Step</span>
        <span class="run-timeline__axis">
          <span
            v-for="tick in ticks"
            :key="tick.label"
            :style="{ left: `${tick.left}%` }"
          >{{ tick.label }}</span>
        </span>
        <span>Time</span>
        <span>Cost</span>
      </div>
      <ol>
        <li
          v-for="step in run.steps"
          :key="`${step.kind}-${step.id}`"
          class="run-timeline__row"
          :class="{
            'run-timeline__row--tool': step.kind === 'tool',
            'run-timeline__row--on': step.id === selectedId
          }"
          :aria-current="step.id === selectedId ? 'true' : undefined"
          data-step
        >
          <span class="run-timeline__number">{{ step.kind === 'call' ? step.number : '' }}</span>
          <span
            v-if="step.kind === 'tool'"
            class="run-timeline__step"
          >
            <GenaiLabel tone="tool">tool</GenaiLabel>
            <code>{{ step.name }}</code>
          </span>
          <button
            v-else
            type="button"
            class="run-timeline__step run-timeline__open"
            @click="emit('select', step.call)"
          >
            <ProviderGlyph :provider="step.call.provider" />
            <b>{{ modelName(step.call) }}</b>
            <GenaiLabel
              v-if="step.call.error"
              tone="error"
            >
              {{ callOutcome(step.call).text }}
            </GenaiLabel>
            <GenaiLabel
              v-else-if="step.call.tool_calls"
              tone="tool"
            >
              <span class="sr-only">tool calls:</span>{{ step.call.tool_calls }}
            </GenaiLabel>
          </button>
          <span
            class="run-timeline__track"
            aria-hidden="true"
          >
            <i
              class="run-timeline__bar"
              :class="{
                'run-timeline__bar--tool': step.kind === 'tool',
                'run-timeline__bar--error': step.kind === 'call' && step.call.error
              }"
              :style="{ left: `${step.left}%`, width: `${step.width}%` }"
            ><i
              v-if="step.kind === 'call' && !step.call.error"
              :style="{ width: `${step.waitPercent}%` }"
            /></i>
          </span>
          <span class="run-timeline__number">{{ formatMs(step.durationMs) }}</span>
          <GenaiCost
            v-if="step.kind === 'call'"
            :call="step.call"
          />
        </li>
      </ol>
    </div>

    <ul
      class="run-timeline__legend"
      aria-label="Bars"
    >
      <li><i class="run-timeline__key--wait" />waiting for the first token</li>
      <li><i class="run-timeline__key--call" />model call</li>
      <li v-if="hasTools">
        <i class="run-timeline__bar--tool" />tool, as measured by the app
      </li>
      <li v-if="hasErrors">
        <i class="run-timeline__bar--error" />failed call
      </li>
    </ul>
  </div>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

.run-timeline {
  @include g.tokens;

  font-size: 12px;
}

.run-timeline__box {
  border: 1px solid var(--g-line);
  border-radius: 6px;
  overflow: hidden;
}

.run-timeline__row {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) 170px 58px 78px;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 0 12px;

  & + & {
    border-top: 1px solid var(--g-line);
  }
}

.run-timeline__row--head {
  @include g.caps;

  min-height: 30px;
  border-bottom: 1px solid var(--g-line);
  background: var(--g-sub);
}

.run-timeline__row--tool {
  background: var(--g-sub);
}

.run-timeline__row--on {
  background: var(--g-sel);
  outline: 1px solid var(--g-sel-line);
  outline-offset: -1px;
}

.run-timeline__number {
  @include g.mono;

  color: var(--g-muted);
  white-space: nowrap;
}

.run-timeline__step {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;

  b,
  code {
    @include g.ellipsis;

    color: var(--g-strong);
  }
}

.run-timeline__open {
  @include g.focus(2px);

  &:hover b {
    text-decoration: underline;
  }
}

.run-timeline__axis {
  position: relative;
  height: 12px;

  span {
    @include g.mono(10px);

    position: absolute;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    white-space: nowrap;
    transform: translateX(-50%);

    &:first-child {
      transform: none;
    }
  }
}

.run-timeline__track {
  position: relative;
  height: 14px;
  border-radius: 2px;
  background: var(--g-track);
}

.run-timeline__bar {
  position: absolute;
  top: 0;
  bottom: 0;
  min-width: 3px;
  border-radius: 2px;
  background: var(--g-llm);
  overflow: hidden;

  i {
    display: block;
    height: 100%;
    background: repeating-linear-gradient(135deg, var(--g-llm) 0 2px, var(--g-llm-wait) 2px 5px);
  }
}

.run-timeline__bar--tool {
  border: 1px solid var(--g-tool);
  background: repeating-linear-gradient(90deg, var(--g-tool) 0 3px, transparent 3px 5px);
}

.run-timeline__bar--error {
  border: 1.5px solid rgb(var(--rose-600));
  background: transparent;
}

.run-timeline__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding: 8px 2px 0;
  color: var(--g-muted);

  li {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  i {
    width: 18px;
    height: 10px;
    border-radius: 2px;
  }
}

.run-timeline__key--wait {
  background: repeating-linear-gradient(135deg, var(--g-llm) 0 2px, var(--g-llm-wait) 2px 5px);
}

.run-timeline__key--call {
  background: var(--g-llm);
}

// A phone: the numbers stay, the bars have no room.
@media (max-width: 639px) {
  .run-timeline__row {
    grid-template-columns: 20px minmax(0, 1fr) 58px 78px;
  }

  .run-timeline__track,
  .run-timeline__axis,
  .run-timeline__legend {
    display: none;
  }
}
</style>
