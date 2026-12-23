<script lang="ts" setup>
import { computed, nextTick, ref, watch } from 'vue'
import { IconSvg } from '@/shared/ui'
import { callOutcome, formatClock, formatMs, formatTokenPair, modelName, type ChatTree } from '../../lib'
import type { GenAITurn } from '../../types'
import { GenaiCost } from '../genai-cost'
import { GenaiLabel } from '../genai-label'
import { ProviderGlyph } from '../provider-glyph'

// Every call of a chat, to jump through a long one. The user's messages are
// its headings: they come from the calls, so the text need not be loaded.
type Props = {
  turns: GenAITurn[]
  tree: ChatTree
  // The calls on screen: the others are in a branch that is closed.
  shown: ReadonlySet<string>
  // The call being read.
  viewId: string
}

const props = defineProps<Props>()
const emit = defineEmits<{ open: [id: string]; goto: [id: string] }>()

const isFailedOnly = ref(false)
const failedCount = computed(() => props.turns.filter((t) => t.error).length)

const rows = computed(() => {
  const prompts = new Map(props.turns.map((t) => [t.id, t.prompt]))
  return props.turns.map((turn) => {
    // The prompt is the last user text: the same one while tools run.
    const isAsked =
      !!turn.prompt && turn.link !== 'retry' && prompts.get(turn.parent_id) !== turn.prompt
    const branch = props.tree.places.get(turn.id)?.at(-1)?.number
    return {
      turn,
      outcome: callOutcome(turn),
      heading: isAsked
        ? { branch: branch ? `branch ${branch}` : '', time: formatClock(turn.started_at).time }
        : null
    }
  })
})
const visible = computed(() =>
  isFailedOnly.value && failedCount.value ? rows.value.filter((r) => r.turn.error) : rows.value
)

const list = ref<HTMLElement | null>(null)
// Only its own scroll: scrollIntoView would move the page too.
const keepInSight = async () => {
  await nextTick()
  const row = list.value?.querySelector<HTMLElement>('[aria-current]')
  if (!row || !list.value) return
  const [box, at] = [list.value.getBoundingClientRect(), row.getBoundingClientRect()]
  // Below the heading that sticks.
  const over = box.top + 34 - at.top
  const under = at.bottom - box.bottom
  if (over > 0) list.value.scrollTop -= over
  else if (under > 0) list.value.scrollTop += under
}
watch(() => props.viewId, keepInSight, { immediate: true })
</script>

<template>
  <section class="call-index">
    <header class="call-index__head">
      <h2>Calls</h2>
      <span class="call-index__count">{{ turns.length }}</span>
      <button
        v-if="failedCount"
        type="button"
        class="call-index__failed"
        :aria-pressed="isFailedOnly"
        data-test="genai-failed-only"
        @click="isFailedOnly = !isFailedOnly"
      >
        Failed {{ failedCount }}
      </button>
      <slot />
    </header>
    <div
      class="call-index__columns"
      aria-hidden="true"
    >
      <span>#</span>
      <span>Model</span>
      <span class="call-index__tokens">Tokens in / out</span>
      <span>Cost</span>
      <span>Time</span>
    </div>
    <ol
      ref="list"
      class="call-index__list"
    >
      <template
        v-for="{ turn, outcome, heading } in visible"
        :key="turn.id"
      >
        <li
          v-if="heading && !isFailedOnly"
          class="call-index__turn"
        >
          <button
            type="button"
            :title="turn.prompt"
            @click="emit('goto', turn.id)"
          >
            <IconSvg
              name="user"
              size="xs"
            />
            <span class="call-index__prompt">{{ turn.prompt }}</span>
            <GenaiLabel v-if="heading.branch">
              {{ heading.branch }}
            </GenaiLabel>
            <span class="call-index__time">{{ heading.time }}</span>
          </button>
        </li>
        <li>
          <button
            type="button"
            class="call-index__row"
            :class="{ 'call-index__row--off': !shown.has(turn.id) }"
            :aria-current="turn.id === viewId ? 'location' : undefined"
            :data-index-call="turn.id"
            @click="emit('open', turn.id)"
          >
            <span class="call-index__number">#{{ tree.numbers.get(turn.id) }}</span>
            <span class="call-index__model">
              <ProviderGlyph :provider="turn.provider" />
              <span
                class="call-index__name"
                :title="modelName(turn)"
              >{{ modelName(turn) }}</span>
              <GenaiLabel
                v-if="outcome.failed"
                tone="error"
                class="call-index__phone"
              >{{ outcome.text }}</GenaiLabel>
              <GenaiLabel v-if="turn.link === 'retry' && !outcome.failed">retry</GenaiLabel>
            </span>
            <span class="call-index__tokens">
              <GenaiLabel
                v-if="outcome.failed"
                tone="error"
              >{{ outcome.text }}</GenaiLabel>
              <template v-else>{{ formatTokenPair(turn) }}</template>
            </span>
            <span><GenaiCost :call="turn" /></span>
            <span>{{ formatMs(turn.duration_ms) }}</span>
          </button>
        </li>
      </template>
    </ol>
  </section>
</template>

<style lang="scss" scoped>
@use '../genai' as g;

@mixin columns {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 100px 78px 60px;
  gap: 6px;
  align-items: center;
  padding: 5px 12px;

  > :nth-child(n + 3) {
    text-align: right;
  }

  @media (max-width: 767px) {
    grid-template-columns: 34px minmax(0, 1fr) 74px 60px;
  }
}

.call-index {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.call-index__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 45px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--g-line);

  h2 {
    font-size: 14px;
    font-weight: 600;
    color: var(--g-strong);
  }
}

.call-index__count {
  @include g.mono;

  color: var(--g-muted);
}

.call-index__failed {
  @include g.button;

  &[aria-pressed='true'] {
    border-color: var(--g-sel-line);
    background: var(--g-sel);
    color: var(--g-accent);
  }
}

.call-index__columns {
  @include columns;
  @include g.caps;

  border-bottom: 1px solid var(--g-line);
  background: var(--g-sub);
}

.call-index__list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.call-index__turn {
  position: sticky;
  top: 0;
  z-index: 1;

  button {
    @include g.focus(-2px);

    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 32px;
    padding: 6px 12px;
    border-bottom: 1px solid var(--g-line);
    background: var(--g-sub);
    color: var(--g-strong);
    font-size: 12px;
    text-align: left;

    @media (max-width: 767px) {
      min-height: 44px;
    }
  }
}

.call-index__prompt {
  @include g.ellipsis;

  flex: 1;
}

.call-index__time {
  @include g.mono(11px);

  flex: none;
  color: var(--g-muted);
}

.call-index__row {
  @include columns;
  @include g.mono;
  @include g.focus(-2px);

  width: 100%;
  min-height: 32px;
  border-bottom: 1px solid var(--g-line);
  text-align: left;

  &:hover,
  &[aria-current] {
    background: var(--g-hover);
  }

  > * {
    white-space: nowrap;
  }

  @media (max-width: 767px) {
    min-height: 44px;
  }
}

.call-index__row--off {
  color: var(--g-muted);
}

.call-index__number {
  color: var(--g-muted);

  [aria-current] > & {
    font-weight: 700;
    color: var(--g-strong);
  }
}

.call-index__model {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-family: 'DM Sans Variable', sans-serif;
}

.call-index__name {
  @include g.ellipsis;
}

.call-index__phone {
  display: none;

  @media (max-width: 767px) {
    display: inline-flex;
  }
}

.call-index__tokens {
  @media (max-width: 767px) {
    display: none;
  }
}
</style>
