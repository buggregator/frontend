<script lang="ts" setup>
import { computed } from 'vue'
import { useFormats } from '@/shared/lib/formats'
import { SectionCard } from '@/shared/ui'
import { durationText } from '../../lib/call-words'
import { answerLine, askedLine, barOf, modelAnswers, timelineLines, timelineScale, type TimelineLine } from '../../lib/timeline-rows'
import type { McpTimeline } from '../../types'

// The calls of a run on one scale of time, each with what happened inside the
// server under it, and the answers of the model between them. An exact tie is a
// full bar, a guess a dashed one.
type Props = {
  timeline: McpTimeline
  // Only this call and what was inside.
  callId?: string
}
const props = withDefaults(defineProps<Props>(), { callId: '' })
// The row that is unfolded.
const openId = defineModel<string>('openId', { default: '' })
defineSlots<{ open(props: { line: TimelineLine }): unknown }>()

const { formatDuration } = useFormats()

const KINDS = { model: 'Request to the model', call: 'MCP call', inside: 'Inside the server', error: 'Error inside the server' } as const
const kindOf = (line: TimelineLine) => KINDS[line.kind] ?? line.kind

const lines = computed(() => timelineLines(props.timeline.rows, props.callId))
const scale = computed(() => timelineScale(lines.value, props.timeline.total_ms, !props.callId))
// Of the whole run: the numbers stay when one call is looked at alone.
const answers = computed(() => modelAnswers(props.timeline.rows))
const subOf = (line: TimelineLine) =>
  line.kind === 'model'
    ? answerLine(line, answers.value)
    : [line.tie === 'time' && 'looks related', line.sub || kindOf(line)].filter(Boolean).join(', ')
const rows = computed(() =>
  lines.value.map((line) => ({
    line,
    bar: barOf(line, scale.value),
    sub: subOf(line),
    asked: askedLine(line, answers.value),
    took: line.duration_ms === null ? 'running' : line.duration_ms ? durationText(line.duration_ms) : ''
  }))
)
const axis = computed(() =>
  [0, 1, 2, 3].map((i) => ({
    at: (i / 3) * 100,
    text: i ? formatDuration((scale.value.length * i) / 3, { unit: 'ms', style: 'compact' }) : '0'
  }))
)
const kinds = computed(() => (Object.keys(KINDS) as (keyof typeof KINDS)[]).filter((k) => lines.value.some((l) => l.kind === k)))
const ties = computed(() => ({
  trace: lines.value.some((l) => l.tie === 'trace'),
  time: lines.value.some((l) => l.tie === 'time'),
  asked: lines.value.some((l) => l.asked_by?.tie === 'guess')
}))
const toggle = (id: string) => (openId.value = openId.value === id ? '' : id)
</script>

<template>
  <SectionCard flush>
    <div class="run-timeline">
      <div
        class="run-timeline__head"
        aria-hidden="true"
      >
        <span>What happened</span>
        <span class="run-timeline__axis">
          <span
            v-for="mark in axis"
            :key="mark.at"
            :style="{ left: `${mark.at}%` }"
          >{{ mark.text }}</span>
        </span>
      </div>
      <ol aria-label="The run, by time">
        <li
          v-for="{ line, bar, sub, asked, took } in rows"
          :key="line.id"
          class="run-timeline__item"
          :class="[`run-timeline__item--${line.kind}`, { 'run-timeline__item--bad': line.is_error, 'run-timeline__item--guess': line.tie === 'time' }]"
        >
          <button
            type="button"
            class="run-timeline__row"
            :aria-expanded="openId === line.id"
            :data-row="line.id"
            @click="toggle(line.id)"
          >
            <span
              class="run-timeline__name"
              :style="{ '--d': Math.min(line.depth, 6) }"
            >
              <span class="run-timeline__kind" />
              <span class="run-timeline__words">
                <b>{{ line.title }}</b>
                <span>{{ sub }}<template v-if="asked">, <span
                  class="run-timeline__asked"
                  :class="{ 'run-timeline__asked--guess': line.asked_by?.tie === 'guess' }"
                >{{ asked }}</span></template></span>
              </span>
            </span>
            <span
              class="run-timeline__track"
              aria-hidden="true"
            ><i
              :class="{ 'run-timeline__point': bar.isMoment }"
              :style="bar.isMoment ? { left: `${bar.left}%` } : { left: `${Math.min(bar.left, 99.2)}%`, width: `${bar.width}%` }"
            /></span>
            <span class="run-timeline__took"><b v-if="line.word">{{ line.word }}</b> {{ took }}</span>
          </button>
          <div
            v-if="openId === line.id"
            class="run-timeline__open"
          >
            <slot
              name="open"
              :line="line"
            />
          </div>
        </li>
      </ol>
      <p class="run-timeline__legend">
        <span
          v-for="kind in kinds"
          :key="kind"
          :class="`run-timeline__item--${kind}`"
        ><span class="run-timeline__kind" />{{ KINDS[kind] }}</span>
        <span v-if="ties.trace"><i />exact tie</span>
        <span
          v-if="ties.time"
          class="run-timeline__item--guess"
        ><i />a guess by time</span>
        <span v-if="ties.asked"><span class="run-timeline__asked--guess">looks asked for</span>a guess by the name of the tool</span>
      </p>
      <p
        v-if="timeline.truncated"
        class="run-timeline__more"
      >
        The run has more than is shown here.
      </p>
    </div>
  </SectionCard>
</template>

<style lang="scss" scoped>
.run-timeline {
  --k: var(--text-3);

  container-type: inline-size;
  font-size: 13px;
}

.run-timeline__item--model {
  --k: var(--type-profiler);
}

.run-timeline__item--call {
  --k: var(--type-mcp);
}

.run-timeline__item--inside {
  --k: var(--accent-text);
}

.run-timeline__item--error {
  --k: var(--err);
}

@mixin columns {
  display: grid;
  grid-template-columns: minmax(0, 290px) minmax(0, 1fr) 78px;
  align-items: center;
  gap: 12px;
  padding: 0 14px;

  @container (max-width: 760px) {
    grid-template-columns: minmax(0, 190px) minmax(0, 1fr) 70px;
  }
}

.run-timeline__head {
  @include columns;

  min-height: 30px;
  border-bottom: 1px solid var(--edge);
  color: var(--text-3);
  font-size: 12px;

  @container (max-width: 560px) {
    grid-template-columns: minmax(0, 1fr);

    > :first-child {
      display: none;
    }
  }
}

.run-timeline__axis {
  position: relative;
  height: 18px;
  font-variant-numeric: tabular-nums;

  span {
    position: absolute;
    white-space: nowrap;
    transform: translateX(-50%);
  }

  span:first-child {
    transform: none;
  }

  span:last-child {
    transform: translateX(-100%);
  }
}

.run-timeline__item + .run-timeline__item {
  border-top: 1px solid var(--edge);
}

.run-timeline__item--bad {
  box-shadow: inset 3px 0 var(--err);
}

.run-timeline__row {
  @include columns;

  width: 100%;
  min-height: 38px;
  padding-block: 4px;
  text-align: left;

  &:hover {
    background: var(--field);
  }

  &[aria-expanded='true'] {
    background: var(--chosen);

    .run-timeline__words span,
    .run-timeline__took {
      color: var(--text);
    }
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  @container (max-width: 560px) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 3px 10px;
    min-height: 52px;
    padding-block: 7px;
  }
}

.run-timeline__name {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding-left: calc(var(--d) * 16px);
}

.run-timeline__words {
  min-width: 0;

  > b,
  > span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  > b {
    font-weight: 600;
  }

  > span {
    color: var(--text-3);
    font-size: 12px;
    line-height: 1.3;
  }
}

.run-timeline__asked--guess {
  text-decoration: underline dashed;
  text-underline-offset: 2px;
}

.run-timeline__kind {
  flex: none;
  width: 9px;
  height: 9px;
  border-radius: 2px;
  background: var(--k);
}

.run-timeline__track {
  position: relative;
  height: 16px;

  &::before {
    position: absolute;
    inset: 7.5px 0 auto;
    border-top: 1px solid var(--edge);
    content: '';
  }

  i {
    position: absolute;
    top: 2px;
    min-width: 4px;
    height: 12px;
    border-radius: 2px;
    background: var(--k);
  }

  .run-timeline__point {
    width: 12px;
    margin-left: -6px;
    border-radius: 50%;
  }

  @container (max-width: 560px) {
    grid-row: 2;
    grid-column: 1 / -1;
  }
}

.run-timeline__item--guess i {
  border: 1.5px dashed var(--k);
  background: var(--card);
}

.run-timeline__took {
  @apply font-mono;

  color: var(--text-2);
  font-size: 12px;
  text-align: right;

  b {
    display: block;
    font-weight: 600;

    @container (max-width: 560px) {
      display: inline;
    }
  }
}

.run-timeline__item--bad .run-timeline__took b {
  color: var(--err);
}

.run-timeline__open {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 14px 14px;
  border-top: 1px solid var(--edge);
}

.run-timeline__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  padding: 9px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-2);
  font-size: 12.5px;

  > span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  i {
    width: 18px;
    height: 9px;
    border-radius: 2px;
    background: var(--k);
  }

  .run-timeline__item--guess i {
    background: none;
  }
}

.run-timeline__more {
  padding: 0 14px 10px;
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
