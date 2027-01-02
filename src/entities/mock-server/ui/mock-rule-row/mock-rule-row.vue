<script lang="ts" setup>
import { computed, ref } from 'vue'
import { plainCountOf } from '@/shared/lib/formats/count-text'
import { useMovedFocus } from '@/shared/lib/use-moved-focus'
import { AppButton, IconSvg, SwitchField } from '@/shared/ui'
import { conditionsCountText, conditionText } from '../../lib/mock-conditions'
import { delayText } from '../../lib/mock-format'
import type { MockRule } from '../../types'
import { MockBadge } from '../mock-badge'
import { MockPath } from '../mock-path'

type Props = {
  rule: MockRule
  order: number
  hits?: number
  selected?: boolean
  answered?: boolean
  near?: boolean
  canMoveUp?: boolean
  canMoveDown?: boolean
}

const props = withDefaults(defineProps<Props>(), { hits: 0 })

const emit = defineEmits<{
  select: [rule: MockRule]
  edit: [rule: MockRule]
  toggle: [rule: MockRule]
  move: [rule: MockRule, delta: -1 | 1]
}>()

const label = computed(() => props.rule.name || `${props.rule.method} ${props.rule.path}`)

const main = ref<HTMLButtonElement | null>(null)
const { hold } = useMovedFocus(() => props.order, main)
const move = (delta: -1 | 1) => {
  hold()
  emit('move', props.rule, delta)
}

const conditions = computed(() => props.rule.conditions ?? [])
const conditionsTitle = computed(() => conditions.value.map(conditionText).join('\n'))
</script>

<template>
  <div
    class="mock-rule-row"
    :class="{
      'mock-rule-row--selected': selected,
      'mock-rule-row--off': !rule.enabled
    }"
  >
    <SwitchField
      class="mock-rule-row__switch"
      :label="`Enabled: ${label}`"
      hide-label
      small
      :model-value="rule.enabled"
      :disabled="rule.read_only"
      :title="
        rule.read_only ? 'Defined in buggregator.yaml' : rule.enabled ? 'Turn off' : 'Turn on'
      "
      @update:model-value="emit('toggle', rule)"
    />

    <button
      ref="main"
      type="button"
      class="mock-rule-row__main"
      :aria-pressed="selected"
      :title="rule.read_only ? 'Show its requests' : 'Show its requests · double-click to edit'"
      @click="emit('select', rule)"
      @dblclick="emit('edit', rule)"
    >
      <span class="mock-rule-row__top">
        <span class="mock-rule-row__order">{{ order }}</span>
        <MockBadge :method="rule.method" />
        <MockPath
          class="mock-rule-row__path"
          :path="rule.path"
          truncate
        />
      </span>
      <span class="mock-rule-row__sub">
        <span
          v-if="rule.read_only"
          class="mock-rule-row__tag mock-rule-row__tag--yaml"
        >yaml</span>
        <span
          v-if="rule.name"
          class="mock-rule-row__name"
        >{{ rule.name }}</span>
        <i
          v-else
          class="mock-rule-row__name"
        >no name</i>
        <span
          v-if="rule.project"
          class="mock-rule-row__tag"
        >{{ rule.project }}</span>
        <span
          v-if="rule.delay_ms"
          class="mock-rule-row__tag"
        >{{ delayText(rule.delay_ms) }}</span>
        <span
          v-if="conditions.length"
          class="mock-rule-row__tag mock-rule-row__tag--conditions"
          :title="conditionsTitle"
        >{{ conditionsCountText(conditions.length) }}</span>
        <span
          v-if="answered"
          class="mock-rule-row__flag mock-rule-row__flag--ok"
        ><IconSvg
          name="check"
          size="xs"
        /> answered this</span>
        <span
          v-if="near"
          class="mock-rule-row__flag mock-rule-row__flag--near"
        >close, didn't match</span>
      </span>
    </button>

    <span class="mock-rule-row__right">
      <MockBadge :status="rule.status" />
      <span
        class="mock-rule-row__hits"
        title="Requests answered (stored events)"
      >{{ plainCountOf(hits, 'hit') }}</span>
    </span>

    <span class="mock-rule-row__actions">
      <AppButton
        icon="edit"
        icon-only
        :label="rule.read_only ? `Open ${label}` : `Edit ${label}`"
        :title="rule.read_only ? 'Open (read-only)' : 'Edit'"
        @click="emit('edit', rule)"
      />
      <span
        v-if="!rule.read_only"
        class="mock-rule-row__moves"
      >
        <AppButton
          icon="arrow-up"
          icon-only
          :label="`Move ${label} up`"
          :disabled="!canMoveUp"
          @click="move(-1)"
        />
        <AppButton
          icon="arrow-down"
          icon-only
          :label="`Move ${label} down`"
          :disabled="!canMoveDown"
          @click="move(1)"
        />
      </span>
    </span>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-list-row' as *;

@include rule-list-row('.mock-rule-row');

.mock-rule-row--off .mock-rule-row__path {
  text-decoration: line-through;
}

.mock-rule-row__actions {
  align-items: center;
}

.mock-rule-row__tag,
.mock-rule-row__flag {
  white-space: nowrap;
}

.mock-rule-row__flag {
  font-weight: 500;
}

.mock-rule-row__flag--ok {
  color: var(--ok);
}

.mock-rule-row__flag--near {
  color: var(--warn);
}
</style>
