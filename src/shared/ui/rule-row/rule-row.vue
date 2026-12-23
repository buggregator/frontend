<script lang="ts" setup>
import { IconSvg } from '../icon-svg'
// One rule in the list of a rules page (SMTP rules #531, HTTP proxy rules):
// switch, order, what it matches in mono, name and tags, its answer, hits and
// the move buttons.
type Props = {
  order: number
  // The rule's name for the controls.
  label: string
  name?: string
  enabled: boolean
  readOnly?: boolean
  // The first badge: the SMTP stage, the HTTP method.
  lead: string
  condition: string
  // The condition matches everything: shown quietly.
  any?: boolean
  title?: string
  // Tags after the name; `source` is «yaml», «api» or «mcp».
  source: string
  tags?: string[]
  // The delay before the answer: a tag with a clock.
  delay?: string
  answer: string
  tone: 'temp' | 'perm' | 'drop' | 'accept'
  hits?: number
  hitsTitle?: string
  selected?: boolean
  canMoveUp?: boolean
  canMoveDown?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  name: '',
  title: undefined,
  tags: () => [],
  delay: '',
  hits: 0,
  hitsTitle: undefined
})

const emit = defineEmits<{ edit: []; toggle: []; move: [delta: -1 | 1] }>()

// Alt+↑/↓ moves the rule; the buttons do the same.
const onKey = (e: KeyboardEvent) => {
  if (!e.altKey || props.readOnly) return
  if (e.key === 'ArrowUp' && props.canMoveUp) {
    e.preventDefault()
    emit('move', -1)
  } else if (e.key === 'ArrowDown' && props.canMoveDown) {
    e.preventDefault()
    emit('move', 1)
  }
}
</script>

<template>
  <div
    class="rule-row"
    :class="{ 'rule-row--selected': selected, 'rule-row--off': !enabled }"
  >
    <button
      type="button"
      role="switch"
      class="rule-row__switch"
      :aria-checked="enabled"
      :aria-label="`Enabled: ${label}`"
      :disabled="readOnly"
      :title="readOnly ? 'Defined in buggregator.yaml' : enabled ? 'Turn off' : 'Turn on'"
      @click="emit('toggle')"
    >
      <span class="rule-row__knob" />
    </button>

    <button
      type="button"
      class="rule-row__main"
      :aria-pressed="selected"
      :aria-keyshortcuts="readOnly ? undefined : 'Alt+ArrowUp Alt+ArrowDown'"
      :title="title"
      @click="emit('edit')"
      @keydown="onKey"
    >
      <span class="rule-row__top">
        <span class="rule-row__order">{{ order }}</span>
        <span class="rule-row__lead">{{ lead }}</span>
        <code
          class="rule-row__cond"
          :class="{ 'rule-row__cond--any': any }"
        >{{ condition }}</code>
      </span>
      <span class="rule-row__sub">
        <span
          v-if="name"
          class="rule-row__name"
        >{{ name }}</span>
        <i
          v-else
          class="rule-row__name"
        >no name</i>
        <span
          class="rule-row__tag"
          :class="{ 'rule-row__tag--yaml': readOnly }"
        >{{ source }}</span>
        <span
          v-if="delay"
          class="rule-row__tag"
        ><IconSvg
          name="clock"
          size="xs"
        /> <span class="sr-only">delay</span> {{ delay }}</span>
        <span
          v-for="tag in tags"
          :key="tag"
          class="rule-row__tag"
        >{{ tag }}</span>
        <span
          v-if="!enabled"
          class="rule-row__tag"
        >off</span>
      </span>
    </button>

    <span class="rule-row__right">
      <span
        class="rule-row__code"
        :class="`rule-row__code--${tone}`"
        data-test="rule-answer"
      ><IconSvg
        v-if="tone === 'drop'"
        name="plug-off"
        size="xs"
      /> {{ answer }}</span>
      <span
        class="rule-row__hits"
        :title="hitsTitle"
      >{{ hits }} {{ hits === 1 ? 'hit' : 'hits' }}</span>
    </span>

    <span
      v-if="!readOnly"
      class="rule-row__actions"
    >
      <button
        type="button"
        class="rule-row__icon"
        :aria-label="`Move ${label} up`"
        title="Move up (Alt+↑)"
        :disabled="!canMoveUp"
        @click="emit('move', -1)"
      >
        <IconSvg
          name="arrow-up"
          size="sm"
        />
      </button>
      <button
        type="button"
        class="rule-row__icon"
        :aria-label="`Move ${label} down`"
        title="Move down (Alt+↓)"
        :disabled="!canMoveDown"
        @click="emit('move', 1)"
      >
        <IconSvg
          name="arrow-down"
          size="sm"
        />
      </button>
    </span>
  </div>
</template>

<style lang="scss" scoped>
.rule-row {
  @apply relative grid items-center gap-x-2 px-3 py-2;
  @apply border-b border-gray-200 dark:border-gray-700;
  @apply hover:bg-gray-100 dark:hover:bg-white/5;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'switch main right'
    'switch main actions';
}

// A thin ring, no bar on the left (design A).
.rule-row--selected {
  @apply bg-blue-50 dark:bg-blue-500/10;
  box-shadow: inset 0 0 0 1px theme('colors.blue.600');
}

.rule-row--off {
  .rule-row__main,
  .rule-row__right {
    @apply opacity-60;
  }
}

.rule-row__switch {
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

.rule-row__knob {
  @apply absolute top-px left-px w-3.5 h-3.5 rounded-full bg-white shadow transition-transform;

  [aria-checked='true'] > & {
    @apply translate-x-3;
  }

  @media (prefers-reduced-motion: reduce) {
    @apply transition-none;
  }
}

.rule-row__main {
  grid-area: main;
  @apply flex flex-col gap-1 min-w-0 text-left rounded;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;
}

.rule-row__top {
  @apply flex items-center gap-2 min-w-0;
}

.rule-row__order {
  @apply w-4 text-right text-2xs font-mono text-gray-500 dark:text-gray-400 shrink-0;
}

.rule-row__lead {
  @apply px-1 rounded text-2xs font-mono font-semibold shrink-0;
  @apply bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300;
}

.rule-row__cond {
  @apply font-mono text-xs truncate text-gray-900 dark:text-gray-100;
  font-variant-ligatures: none;
}

.rule-row__cond--any {
  @apply italic text-gray-500 dark:text-gray-400;
}

.rule-row__sub {
  @apply flex flex-wrap items-center gap-1.5 pl-6 text-xs text-gray-600 dark:text-gray-300;
}

.rule-row__name {
  @apply truncate max-w-[12rem];
}

.rule-row__tag {
  @apply px-1 rounded text-2xs bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-300;
}

.rule-row__tag--yaml {
  @apply bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300;
}

.rule-row__right {
  grid-area: right;
  @apply flex flex-col items-end gap-0.5;
}

.rule-row__code {
  @apply px-1.5 rounded border text-2xs font-mono font-semibold whitespace-nowrap;
}

.rule-row__code--temp {
  @apply text-amber-700 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-500/[.12] dark:border-amber-500/30;
}

.rule-row__code--perm {
  @apply text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-500/[.12] dark:border-rose-500/30;
}

.rule-row__code--drop {
  @apply text-violet-700 bg-violet-50 border-violet-200 dark:text-violet-300 dark:bg-violet-500/[.14] dark:border-violet-500/30;
}

.rule-row__code--accept {
  @apply text-green-700 bg-green-50 border-green-200 dark:text-green-300 dark:bg-green-500/10 dark:border-green-500/30;
}

.rule-row__hits {
  @apply text-2xs font-mono text-gray-500 dark:text-gray-400 whitespace-nowrap;
}

.rule-row__actions {
  grid-area: actions;
  @apply flex justify-end gap-0.5;
}

.rule-row__icon {
  @apply w-6 h-6 rounded text-xs text-gray-600 dark:text-gray-300;
  @apply hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;

  @media (max-width: 639px) {
    @apply w-11 h-11;
  }
}
</style>
