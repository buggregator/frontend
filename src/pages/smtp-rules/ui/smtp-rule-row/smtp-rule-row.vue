<script lang="ts" setup>
import { computed } from 'vue'
import {
  codeTone,
  conditionsSummary,
  conditionText,
  delayText,
  replyText,
  sourceLabel,
  STAGE_SHORT,
  type SmtpRule
} from '@/entities/smtp'

// One SMTP rule in the list (#531, design A): switch, order, stage, the
// condition in mono, name, source, delay, chance, reply code and hits.
type Props = {
  rule: SmtpRule
  order: number
  hits?: number
  selected?: boolean
  canMoveUp?: boolean
  canMoveDown?: boolean
}

const props = withDefaults(defineProps<Props>(), { hits: 0 })

const emit = defineEmits<{
  edit: [rule: SmtpRule]
  toggle: [rule: SmtpRule]
  move: [rule: SmtpRule, delta: -1 | 1]
}>()

const summary = computed(() => conditionsSummary(props.rule.conditions ?? []))
const fullConditions = computed(() => (props.rule.conditions ?? []).map(conditionText).join('\n'))
const label = computed(() => props.rule.name || `${STAGE_SHORT[props.rule.stage]} ${summary.value}`)
const tone = computed(() => codeTone(props.rule.action, props.rule.reply?.code))
const code = computed(() =>
  props.rule.action === 'reply' ? String(props.rule.reply.code) : replyText(props.rule)
)

// Alt+↑/↓ moves the rule (design A); the buttons do the same.
const onKey = (e: KeyboardEvent) => {
  if (!e.altKey || props.rule.read_only) return
  if (e.key === 'ArrowUp' && props.canMoveUp) {
    e.preventDefault()
    emit('move', props.rule, -1)
  } else if (e.key === 'ArrowDown' && props.canMoveDown) {
    e.preventDefault()
    emit('move', props.rule, 1)
  }
}
</script>

<template>
  <div
    class="smtp-rule-row"
    :class="{ 'smtp-rule-row--selected': selected, 'smtp-rule-row--off': !rule.enabled }"
    data-test="smtp-rule-row"
  >
    <button
      type="button"
      role="switch"
      class="smtp-rule-row__switch"
      :aria-checked="rule.enabled"
      :aria-label="`Enabled: ${label}`"
      :disabled="rule.read_only"
      :title="rule.read_only ? 'Defined in buggregator.yaml' : rule.enabled ? 'Turn off' : 'Turn on'"
      @click="emit('toggle', rule)"
    >
      <span class="smtp-rule-row__knob" />
    </button>

    <button
      type="button"
      class="smtp-rule-row__main"
      :aria-pressed="selected"
      :aria-keyshortcuts="rule.read_only ? undefined : 'Alt+ArrowUp Alt+ArrowDown'"
      :title="fullConditions || 'Any mail'"
      @click="emit('edit', rule)"
      @keydown="onKey"
    >
      <span class="smtp-rule-row__top">
        <span class="smtp-rule-row__order">{{ order }}</span>
        <span class="smtp-rule-row__stage">{{ STAGE_SHORT[rule.stage] }}</span>
        <code
          class="smtp-rule-row__cond"
          :class="{ 'smtp-rule-row__cond--any': !rule.conditions?.length }"
        >{{ summary }}</code>
      </span>
      <span class="smtp-rule-row__sub">
        <span
          v-if="rule.name"
          class="smtp-rule-row__name"
        >{{ rule.name }}</span>
        <i
          v-else
          class="smtp-rule-row__name"
        >no name</i>
        <span
          class="smtp-rule-row__tag"
          :class="{ 'smtp-rule-row__tag--yaml': rule.read_only }"
        >{{ sourceLabel(rule.source) }}</span>
        <span
          v-if="rule.project"
          class="smtp-rule-row__tag"
        >{{ rule.project }}</span>
        <span
          v-if="rule.delay_ms"
          class="smtp-rule-row__tag"
        >⏱ {{ delayText(rule.delay_ms) }}</span>
        <span
          v-if="rule.probability < 100"
          class="smtp-rule-row__tag"
        >{{ rule.probability }} %</span>
        <span
          v-if="!rule.enabled"
          class="smtp-rule-row__tag"
        >off</span>
      </span>
    </button>

    <span class="smtp-rule-row__right">
      <span
        class="smtp-rule-row__code"
        :class="`smtp-rule-row__code--${tone}`"
        data-test="smtp-rule-code"
      ><template v-if="tone === 'drop'">⨯ </template>{{ code }}</span>
      <span
        class="smtp-rule-row__hits"
        title="Stored mails this rule answered"
      >{{ hits }} {{ hits === 1 ? 'hit' : 'hits' }}</span>
    </span>

    <span
      v-if="!rule.read_only"
      class="smtp-rule-row__actions"
    >
      <button
        type="button"
        class="smtp-rule-row__icon"
        :aria-label="`Move ${label} up`"
        title="Move up (Alt+↑)"
        :disabled="!canMoveUp"
        @click="emit('move', rule, -1)"
      >
        ↑
      </button>
      <button
        type="button"
        class="smtp-rule-row__icon"
        :aria-label="`Move ${label} down`"
        title="Move down (Alt+↓)"
        :disabled="!canMoveDown"
        @click="emit('move', rule, 1)"
      >
        ↓
      </button>
    </span>
  </div>
</template>

<style lang="scss" scoped>
.smtp-rule-row {
  @apply relative grid items-center gap-x-2 px-3 py-2;
  @apply border-b border-gray-200 dark:border-gray-700;
  @apply hover:bg-gray-100 dark:hover:bg-white/5;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'switch main right'
    'switch main actions';
}

// A thin ring, no bar on the left (design A).
.smtp-rule-row--selected {
  @apply bg-blue-50 dark:bg-blue-500/10;
  box-shadow: inset 0 0 0 1px theme('colors.blue.600');
}

.smtp-rule-row--off {
  .smtp-rule-row__main,
  .smtp-rule-row__right {
    @apply opacity-60;
  }
}

.smtp-rule-row__switch {
  grid-area: switch;
  @apply relative w-[30px] h-[18px] rounded-full shrink-0;
  @apply border border-gray-500 bg-gray-200 dark:bg-gray-700;
  @apply disabled:opacity-50 disabled:cursor-not-allowed;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;

  &[aria-checked='true'] {
    @apply bg-blue-600 border-blue-600;
  }

  // a 40 px hit area (44 on phones) around the small switch
  &::before {
    content: '';
    @apply absolute -inset-2.5;

    @media (max-width: 639px) {
      @apply -inset-3.5;
    }
  }
}

.smtp-rule-row__knob {
  @apply absolute top-px left-px w-3.5 h-3.5 rounded-full bg-white shadow transition-transform;

  [aria-checked='true'] > & {
    @apply translate-x-3;
  }

  @media (prefers-reduced-motion: reduce) {
    @apply transition-none;
  }
}

.smtp-rule-row__main {
  grid-area: main;
  @apply flex flex-col gap-1 min-w-0 text-left rounded;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;
}

.smtp-rule-row__top {
  @apply flex items-center gap-2 min-w-0;
}

.smtp-rule-row__order {
  @apply w-4 text-right text-2xs font-mono text-gray-500 dark:text-gray-400 shrink-0;
}

.smtp-rule-row__stage {
  @apply px-1 rounded text-2xs font-mono font-semibold shrink-0;
  @apply bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300;
}

.smtp-rule-row__cond {
  @apply font-mono text-xs truncate text-gray-900 dark:text-gray-100;
  font-variant-ligatures: none;
}

.smtp-rule-row__cond--any {
  @apply italic text-gray-500 dark:text-gray-400;
}

.smtp-rule-row__sub {
  @apply flex flex-wrap items-center gap-1.5 pl-6 text-xs text-gray-600 dark:text-gray-300;
}

.smtp-rule-row__name {
  @apply truncate max-w-[12rem];
}

.smtp-rule-row__tag {
  @apply px-1 rounded text-2xs bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-300;
}

.smtp-rule-row__tag--yaml {
  @apply bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300;
}

.smtp-rule-row__right {
  grid-area: right;
  @apply flex flex-col items-end gap-0.5;
}

.smtp-rule-row__code {
  @apply px-1.5 rounded border text-2xs font-mono font-semibold whitespace-nowrap;
}

.smtp-rule-row__code--temp {
  @apply text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-500/[.12] dark:border-amber-500/30;
}

.smtp-rule-row__code--perm {
  @apply text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-500/[.12] dark:border-rose-500/30;
}

.smtp-rule-row__code--drop {
  @apply text-violet-700 bg-violet-50 border-violet-200 dark:text-violet-300 dark:bg-violet-500/[.14] dark:border-violet-500/30;
}

.smtp-rule-row__code--accept {
  @apply text-green-700 bg-green-50 border-green-200 dark:text-green-300 dark:bg-green-500/10 dark:border-green-500/30;
}

.smtp-rule-row__hits {
  @apply text-2xs font-mono text-gray-500 dark:text-gray-400 whitespace-nowrap;
}

.smtp-rule-row__actions {
  grid-area: actions;
  @apply flex justify-end gap-0.5;
}

.smtp-rule-row__icon {
  @apply w-6 h-6 rounded text-xs text-gray-600 dark:text-gray-300;
  @apply hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;

  @media (max-width: 639px) {
    @apply w-11 h-11;
  }
}
</style>
