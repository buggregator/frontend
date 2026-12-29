<script lang="ts" setup>
import { useElementSize } from '@vueuse/core'
import { computed, nextTick, ref } from 'vue'
import { AppButton, IconSvg, SelectField, TextField } from '@/shared/ui'
import {
  CONDITION_OPS,
  CONDITION_PLACES,
  MAX_CONDITIONS,
  conditionText,
  emptyCondition,
  needsValue,
  sameCondition
} from '../../lib/mock-conditions'
import type { MockCondition, MockRuleErrors } from '../../types'

type Props = {
  modelValue: MockCondition[]
  errors?: MockRuleErrors
  // Conditions ready to take, from the request the rule is made of.
  offers?: MockCondition[]
  readOnly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  errors: () => ({}),
  offers: () => [],
  readOnly: false
})

const emit = defineEmits<{ 'update:modelValue': [value: MockCondition[]] }>()

const root = ref<HTMLElement | null>(null)
// By the pane, not the window. Not a container query: floating-ui takes a
// query container for the origin of the fixed lists inside, browsers do not.
const { width } = useElementSize(root)
const room = computed(() => {
  if (!width.value || width.value >= 768) return ''
  return width.value >= 416 ? 'mock-conditions--two' : 'mock-conditions--stacked'
})

const update = (i: number, part: Partial<MockCondition>) =>
  emit(
    'update:modelValue',
    props.modelValue.map((c, j) => (j === i ? { ...c, ...part } : c))
  )

const focusName = async (i: number) => {
  await nextTick()
  const names = root.value?.querySelectorAll<HTMLInputElement>('.mock-conditions__name input')
  const target = names?.[Math.min(i, names.length - 1)]
  if (target) target.focus()
  else root.value?.querySelector<HTMLButtonElement>('.mock-conditions__add')?.focus()
}

const add = () => {
  emit('update:modelValue', [...props.modelValue, emptyCondition()])
  focusName(props.modelValue.length)
}

// Focus stays in the list: on the row that took the removed one's place.
const remove = (i: number) => {
  emit(
    'update:modelValue',
    props.modelValue.filter((_, j) => j !== i)
  )
  focusName(i)
}

const offerValue = (offer: MockCondition) =>
  needsValue(offer.op) ? `= ${offer.value || '(empty)'}` : 'is present'
const isTaken = (offer: MockCondition) => props.modelValue.some((c) => sameCondition(c, offer))
const toggleOffer = (offer: MockCondition) =>
  emit(
    'update:modelValue',
    isTaken(offer) ? props.modelValue.filter((c) => !sameCondition(c, offer)) : [...props.modelValue, { ...offer }]
  )

// A long form shows its first fields; the rest on a click.
const OFFERS_SHOWN = 12
const allOffers = ref(false)
const shownOffers = computed(() => (allOffers.value ? props.offers : props.offers.slice(0, OFFERS_SHOWN)))
const offersRow = ref<HTMLElement | null>(null)
const showAllOffers = async () => {
  allOffers.value = true
  await nextTick()
  offersRow.value?.querySelectorAll('button')[OFFERS_SHOWN]?.focus()
}

const errorOf = (i: number) => props.errors[`conditions.${i}`]
// The server words a value error "value must be …"; everything else is the name's.
const valueError = (i: number) => /^value/i.test(errorOf(i) ?? '')
const errorId = (i: number) => `mock-err-conditions-${i}`

const placeOf = (c: MockCondition) => CONDITION_PLACES.find((p) => p.value === c.in) ?? CONDITION_PLACES[0]
</script>

<template>
  <div
    v-if="!readOnly || modelValue.length"
    ref="root"
    class="mock-conditions"
    :class="room"
    role="group"
    aria-labelledby="mock-conditions-label"
    aria-describedby="mock-conditions-hint"
  >
    <span
      id="mock-conditions-label"
      class="mock-conditions__label"
    >
      Conditions
      <span class="mock-conditions__hint">{{
        modelValue.length ? `${modelValue.length} · all must hold` : 'optional'
      }}</span>
    </span>

    <div
      v-for="(c, i) in modelValue"
      :key="i"
      class="mock-conditions__row"
    >
      <div class="mock-conditions__fields">
        <div class="mock-conditions__in">
          <SelectField
            :label="`Condition ${i + 1} looks at`"
            hide-label
            size="md"
            :options="CONDITION_PLACES"
            :model-value="c.in"
            :disabled="readOnly"
            @update:model-value="update(i, { in: $event as MockCondition['in'] })"
          />
        </div>
        <div class="mock-conditions__name">
          <TextField
            :label="`Condition ${i + 1} ${placeOf(c).nameLabel}`"
            hide-label
            mono
            :model-value="c.name"
            :placeholder="placeOf(c).example"
            :readonly="readOnly"
            :invalid="!!errorOf(i) && !valueError(i)"
            :aria-describedby="errorOf(i) ? errorId(i) : undefined"
            spellcheck="false"
            autocomplete="off"
            @update:model-value="update(i, { name: $event })"
          />
        </div>
        <div class="mock-conditions__op">
          <SelectField
            :label="`Condition ${i + 1} comparison`"
            hide-label
            size="md"
            :options="CONDITION_OPS"
            :model-value="c.op"
            :disabled="readOnly"
            @update:model-value="update(i, { op: $event as MockCondition['op'] })"
          />
        </div>
        <div
          v-if="needsValue(c.op)"
          class="mock-conditions__value"
        >
          <TextField
            :label="`Condition ${i + 1} value`"
            hide-label
            mono
            :model-value="c.value ?? ''"
            placeholder="Value"
            :readonly="readOnly"
            :invalid="valueError(i)"
            :aria-describedby="valueError(i) ? errorId(i) : undefined"
            spellcheck="false"
            autocomplete="off"
            @update:model-value="update(i, { value: $event })"
          />
        </div>
        <span
          v-else
          class="mock-conditions__value mock-conditions__novalue"
        >no value needed</span>
      </div>
      <AppButton
        v-if="!readOnly"
        size="form"
        icon="times"
        icon-only
        :label="`Remove condition ${i + 1}${c.name ? ` (${c.name})` : ''}`"
        @click="remove(i)"
      />
      <p
        v-if="errorOf(i)"
        :id="errorId(i)"
        class="mock-conditions__error"
      >
        <IconSvg
          name="alert"
          size="sm"
        /> {{ errorOf(i) }}
      </p>
    </div>

    <p
      v-if="errors.conditions"
      id="mock-err-conditions"
      class="mock-conditions__error"
      role="alert"
    >
      <IconSvg
        name="alert"
        size="sm"
      /> {{ errors.conditions }}
    </p>

    <button
      v-if="!readOnly"
      type="button"
      class="mock-conditions__add"
      :disabled="modelValue.length >= MAX_CONDITIONS"
      @click="add"
    >
      <IconSvg
        name="plus"
        size="sm"
      /> Add condition
      <span
        v-if="modelValue.length >= MAX_CONDITIONS"
        class="mock-conditions__hint"
      >(at most {{ MAX_CONDITIONS }})</span>
    </button>

    <div
      v-if="!readOnly && offers.length"
      ref="offersRow"
      class="mock-conditions__offers"
      role="group"
      aria-labelledby="mock-conditions-offers"
    >
      <span
        id="mock-conditions-offers"
        class="mock-conditions__hint"
      >Form fields of the request</span>
      <AppButton
        v-for="offer in shownOffers"
        :key="conditionText(offer)"
        class="mock-conditions__offer"
        :pressed="isTaken(offer)"
        :disabled="!isTaken(offer) && modelValue.length >= MAX_CONDITIONS"
        :title="conditionText(offer)"
        @click="toggleOffer(offer)"
      >
        <span class="mock-conditions__offer-text">{{ offer.name }} {{ offerValue(offer) }}</span>
      </AppButton>
      <button
        v-if="shownOffers.length < offers.length"
        type="button"
        class="mock-conditions__add"
        @click="showAllOffers"
      >
        Show all {{ offers.length }}
      </button>
    </div>

    <p
      id="mock-conditions-hint"
      class="mock-conditions__hint"
    >
      <template v-if="modelValue.length">
        Rules are tried top to bottom: keep this rule <b>above</b> a general rule for the same
        path. Header names ignore case. Body field: <code>card.token</code>,
        <code>items.0.id</code>, <code>items.*.id</code> (any item). Form field: the name as sent, decoded,
        <code>metadata[order_id]</code>. A missing field never equals.
      </template>
      <template v-else>
        Match a request header, a JSON body field or a form field too, e.g.
        <code>Authorization</code> equals <code>Bearer good</code>.
      </template>
    </p>
  </div>
</template>

<style lang="scss" scoped>
.mock-conditions {
  @apply flex flex-col gap-2 min-w-0;
}

.mock-conditions__label {
  @apply flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300;
}

.mock-conditions__hint {
  @apply text-2xs font-normal text-gray-500 dark:text-gray-400;

  code {
    @apply font-mono;
  }

  b {
    @apply font-semibold text-gray-700 dark:text-gray-200;
  }
}

.mock-conditions__row {
  @apply grid gap-x-2 gap-y-1 items-start;
  grid-template-columns: minmax(0, 1fr) auto;

  // stacked rows: a line between conditions keeps them apart
  .mock-conditions--stacked & + & {
    @apply pt-2 border-t border-gray-200 dark:border-gray-700;
  }
}

// Where / name / comparison / value: one line when the pane has room, two on
// a narrower one (where + comparison beside name + value), stacked when narrow.
.mock-conditions__fields {
  @apply grid gap-2 min-w-0;
  grid-template-columns: 7.5rem minmax(0, 2fr) 9.5rem minmax(0, 3fr);

  > * {
    @apply flex min-w-0;
  }

  .mock-conditions--two & {
    grid-template-columns: 9.5rem minmax(0, 1fr);

    .mock-conditions__in {
      grid-column: 1;
      grid-row: 1;
    }

    .mock-conditions__op {
      grid-column: 1;
      grid-row: 2;
    }

    .mock-conditions__name {
      grid-column: 2;
      grid-row: 1;
    }

    .mock-conditions__value {
      grid-column: 2;
      grid-row: 2;
    }
  }

  .mock-conditions--stacked & {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);

    .mock-conditions__in {
      grid-column: 1;
      grid-row: 1;
    }

    .mock-conditions__op {
      grid-column: 2;
      grid-row: 1;
    }

    .mock-conditions__name {
      grid-column: 1 / -1;
      grid-row: 2;
    }

    .mock-conditions__value {
      grid-column: 1 / -1;
      grid-row: 3;
    }
  }
}

.mock-conditions__novalue {
  @apply flex items-center h-9 px-2 text-2xs italic text-gray-500 dark:text-gray-400;

  .mock-conditions--stacked & {
    @apply hidden;
  }
}

.mock-conditions__offers {
  @apply flex flex-wrap items-center gap-1 min-w-0;
}

.mock-conditions__offer {
  @apply h-auto max-w-full min-w-0 py-1 font-mono;
  // as tall as the other buttons, taller only for a second line
  min-height: 28px;

  @media (max-width: 639px) {
    min-height: var(--f-h-phone);
  }
}

.mock-conditions__offer-text {
  // the whole name of a nested field, and its value
  @apply max-w-80 line-clamp-2 whitespace-normal break-all text-left leading-tight;
}

.mock-conditions__error {
  @apply col-span-full text-xs text-red-700 dark:text-red-400;
}

.mock-conditions__add {
  @apply self-start text-xs text-blue-700 dark:text-blue-400 hover:underline;
  @apply disabled:text-gray-500 disabled:no-underline disabled:cursor-not-allowed;

  @media (max-width: 639px) {
    @apply min-h-11;
  }
}
</style>
