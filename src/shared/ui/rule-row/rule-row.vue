<script lang="ts" setup>
import { ref } from 'vue'
import { plainCountOf } from '../../lib/formats/count-text'
import { useMovedFocus } from '../../lib/use-moved-focus'
import { AppButton } from '../app-button'
import { SwitchField } from '../fields'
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

const main = ref<HTMLButtonElement | null>(null)
const { hold } = useMovedFocus(() => props.order, main)
const move = (delta: -1 | 1) => {
  hold()
  emit('move', delta)
}

// Alt+↑/↓ moves the rule; the buttons do the same.
const onKey = (e: KeyboardEvent) => {
  if (!e.altKey || props.readOnly) return
  if (e.key === 'ArrowUp' && props.canMoveUp) {
    e.preventDefault()
    move(-1)
  } else if (e.key === 'ArrowDown' && props.canMoveDown) {
    e.preventDefault()
    move(1)
  }
}
</script>

<template>
  <div
    class="rule-row"
    :class="{ 'rule-row--selected': selected, 'rule-row--off': !enabled }"
  >
    <SwitchField
      class="rule-row__switch"
      hide-label
      small
      :label="`Enabled: ${label}`"
      :model-value="enabled"
      :disabled="readOnly"
      :title="readOnly ? 'Defined in buggregator.yaml' : enabled ? 'Turn off' : 'Turn on'"
      @update:model-value="emit('toggle')"
    />

    <button
      ref="main"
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
      >{{ plainCountOf(hits, 'hit') }}</span>
    </span>

    <span
      v-if="!readOnly"
      class="rule-row__actions rule-row__moves"
    >
      <AppButton
        icon="arrow-up"
        icon-only
        :label="`Move ${label} up`"
        title="Move up (Alt+↑)"
        :disabled="!canMoveUp"
        @click="move(-1)"
      />
      <AppButton
        icon="arrow-down"
        icon-only
        :label="`Move ${label} down`"
        title="Move down (Alt+↓)"
        :disabled="!canMoveDown"
        @click="move(1)"
      />
    </span>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-list-row' as *;

@include rule-list-row('.rule-row');

.rule-row__lead {
  @apply font-mono;

  flex: none;
  color: var(--info);
  font-size: 12px;
  font-weight: 600;
}

.rule-row__cond {
  @apply font-mono truncate;

  font-size: 12.5px;
  font-variant-ligatures: none;
}

.rule-row__cond--any {
  color: var(--text-3);
  font-style: italic;
}

.rule-row__tag {
  white-space: nowrap;
}

.rule-row__code {
  @apply font-mono;

  padding: 1px 7px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.rule-row__code--temp {
  background: var(--warn-bg);
  color: var(--warn);
}

.rule-row__code--perm {
  background: var(--err-bg);
  color: var(--err);
}

.rule-row__code--drop {
  background: var(--field);
  color: var(--text-2);
}

.rule-row__code--accept {
  background: var(--ok-bg);
  color: var(--ok);
}
</style>
