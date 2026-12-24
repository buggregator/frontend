<script lang="ts" setup>
import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRef, useId, watch } from 'vue'
import { useDialogFocus } from '../../lib/use-dialog-focus'
import { usePopoverPlace } from '../../lib/use-popover-place'
import { IconSvg } from '../icon-svg'
import { formatCount, optionLabel, type FieldOption, type ListStatus } from './types'
import { useFieldList } from './use-field-list'

// The one list of the kit (SelectField, MultiSelect, period, sort, «+
// Filter»): under its field, on a phone a sheet from the bottom.
type Props = {
  label: string
  options: FieldOption[]
  picked: string[]
  excluded?: string[]
  multi?: boolean
  // «not» at the end of a row; Shift+Enter does the same.
  canExclude?: boolean
  // A typed value that nobody sent yet can be picked.
  canType?: boolean
  // The word that clears the pick: «Any». None: the field always has a value.
  anyLabel?: string
  status?: ListStatus
  // The field: a click on it is not a click outside.
  anchor?: HTMLElement | null
}
const props = withDefaults(defineProps<Props>(), {
  excluded: () => [],
  anyLabel: '',
  status: 'ready',
  anchor: null
})
const emit = defineEmits<{
  pick: [value: string]
  exclude: [value: string]
  remove: [value: string]
  clear: []
  retry: []
  // false: the focus is already somewhere else.
  close: [refocus: boolean]
}>()

const SEARCH_FROM = 10

const uid = useId()
const root = ref<HTMLElement | null>(null)
const target = ref<HTMLElement | null>(null)
const isPhone = useMediaQuery('(max-width: 639px)')

const searchable = computed(() => !!props.canType || props.options.length >= SEARCH_FROM)
const { query, active, shown, start, onKeydown } = useFieldList(root, {
  options: () => props.options,
  picked: () => props.picked,
  searchable: () => searchable.value,
  canType: () => !!props.canType,
  onPick: (value, not) => (not && props.canExclude ? emit('exclude', value) : emit('pick', value))
})

const isEmpty = computed(() => props.status === 'ready' && !shown.value.length)
const groupAt = (i: number) => {
  const { group } = shown.value[i]
  return group !== shown.value[i - 1]?.group ? group : undefined
}
const optionId = (i: number) => `${uid}-${i}`
const isOn = (o: FieldOption) => props.picked.includes(o.value)
const isOut = (o: FieldOption) => props.excluded.includes(o.value)

const place = usePopoverPlace(toRef(props, 'anchor'), root, { gap: 4, floating: true })
// Opened upwards the list stands on its lower edge: getting shorter while the
// person types, it would move the search box away. It keeps its first height.
const held = ref<string>()
watch(
  query,
  () => {
    const top = root.value?.getBoundingClientRect().top ?? 0
    const isAbove = top < (props.anchor?.getBoundingClientRect().top ?? 0)
    if (isAbove && !isPhone.value && !held.value) {
      held.value = `min(${root.value?.offsetHeight}px, var(--popover-room))`
    }
  },
  { flush: 'sync' }
)

// Inside a modal <dialog> the rest of the page is inert: the sheet goes there.
const sheetHome = props.anchor?.closest('dialog') ?? 'body'

// The phone sheet is a modal: Tab stays in it.
if (isPhone.value) useDialogFocus(root, () => emit('close', true))
const onEscape = (e: KeyboardEvent) => {
  e.stopPropagation()
  e.preventDefault()
  emit('close', true)
}

const isOutside = (node: Node | null) =>
  !!node && !root.value?.contains(node) && !props.anchor?.contains(node)
// Not on a phone: the sheet would be gone before the click, and the click would
// land on what is under it. There the scrim takes the click.
const onPointer = (e: PointerEvent) =>
  !isPhone.value && isOutside(e.target as Node) && emit('close', false)
// «Try again» goes away with the error: the focus stays in the list.
const retry = () => {
  target.value?.focus({ preventScroll: true })
  emit('retry')
}
const onFocusOut = (e: FocusEvent) =>
  !isPhone.value && isOutside(e.relatedTarget as Node | null) && emit('close', false)

onMounted(async () => {
  document.addEventListener('pointerdown', onPointer)
  await nextTick()
  start()
  target.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointer))
</script>

<template>
  <Teleport
    :to="sheetHome"
    :disabled="!isPhone"
  >
    <div
      v-if="isPhone"
      class="field-list__scrim"
      aria-hidden="true"
      data-test="field-list-scrim"
      @click="emit('close', true)"
    />
    <div
      ref="root"
      class="field-list"
      :class="{ 'field-list--sheet': isPhone }"
      :style="[place, { minHeight: held }]"
      :role="isPhone ? 'dialog' : undefined"
      :aria-modal="isPhone ? 'true' : undefined"
      :aria-label="isPhone ? label : undefined"
      data-test="field-list"
      @keydown.esc="onEscape"
      @focusout="onFocusOut"
    >
      <div
        v-if="isPhone || anyLabel"
        class="field-list__head"
      >
        <span class="field-list__title">{{ label }}</span>
        <button
          v-if="anyLabel"
          type="button"
          class="field-list__link"
          :disabled="!picked.length && !excluded.length"
          data-test="field-list-any"
          @click="emit('clear')"
        >
          {{ anyLabel }}
        </button>
        <button
          v-if="isPhone"
          type="button"
          class="field-list__close"
          aria-label="Close"
          @click="emit('close', true)"
        >
          <IconSvg
            name="times"
            size="md"
          />
        </button>
      </div>

      <!-- The one text input of a list. -->
      <input
        v-if="searchable"
        ref="target"
        v-model="query"
        type="text"
        class="field-list__search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded="true"
        :aria-controls="`${uid}-list`"
        :aria-activedescendant="shown.length ? optionId(active) : undefined"
        :aria-label="`Find: ${label}`"
        :placeholder="canType ? 'Find or type a value' : 'Find a value'"
        autocomplete="off"
        spellcheck="false"
        @keydown="onKeydown"
      >

      <div
        v-if="status === 'loading'"
        class="field-list__note"
        role="status"
        aria-label="Loading values"
      >
        <span class="field-list__skeleton" />
        <span class="field-list__skeleton field-list__skeleton--short" />
      </div>
      <p
        v-else-if="status === 'error'"
        class="field-list__note"
        role="alert"
      >
        <IconSvg
          name="alert"
          size="sm"
        />
        Could not load the values
        <button
          type="button"
          class="field-list__link"
          @click="retry"
        >
          Try again
        </button>
      </p>
      <p
        v-else-if="isEmpty"
        class="field-list__note"
      >
        {{ query ? 'Nothing found' : 'No values yet' }}
      </p>

      <ul
        :id="`${uid}-list`"
        :ref="(el) => !searchable && (target = el as HTMLElement)"
        class="field-list__list"
        role="listbox"
        :tabindex="searchable ? undefined : 0"
        :aria-label="label"
        :aria-multiselectable="multi || undefined"
        :aria-activedescendant="!searchable && shown.length ? optionId(active) : undefined"
        @keydown="!searchable && onKeydown($event)"
      >
        <template
          v-for="(o, i) in shown"
          :key="o.value"
        >
          <li
            v-if="groupAt(i)"
            role="presentation"
            class="field-list__group"
          >
            {{ groupAt(i) }}
          </li>
          <li
            :id="optionId(i)"
            role="option"
            class="field-list__option"
            :class="{ 'field-list__option--on': isOn(o) }"
            :aria-selected="isOn(o)"
            :data-active="i === active"
            :data-value="o.value"
            @mousedown.prevent
            @mousemove="active = i"
            @click="emit('pick', o.value)"
          >
            <span
              class="field-list__mark"
              :class="{ 'field-list__mark--box': multi, 'field-list__mark--on': multi && isOn(o) }"
              aria-hidden="true"
            ><IconSvg
              v-if="isOn(o)"
              name="check"
              size="xs"
            /></span>
            <span class="field-list__name">
              <template v-if="isOut(o)">not </template>{{ optionLabel(o) }}
            </span>
            <span
              v-if="o.hint"
              class="field-list__hint"
            >{{ o.hint }}</span>
            <span
              v-if="o.count != null"
              class="field-list__count"
            >{{ formatCount(o.count) }}</span>
            <button
              v-if="canExclude"
              type="button"
              tabindex="-1"
              class="field-list__not"
              :class="{ 'field-list__not--on': isOut(o) }"
              :aria-pressed="isOut(o)"
              :aria-label="`Not ${optionLabel(o)}`"
              title="Hide these (Shift Enter)"
              @click.stop="emit('exclude', o.value)"
            >
              not
            </button>
            <button
              v-if="o.canRemove"
              type="button"
              tabindex="-1"
              class="field-list__remove"
              :aria-label="`Reset ${optionLabel(o)}`"
              title="Reset this filter"
              @click.stop="emit('remove', o.value)"
            >
              <IconSvg
                name="times"
                size="xs"
              />
            </button>
          </li>
        </template>
      </ul>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.field-list {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  min-width: 220px;
  max-width: 340px;
  max-height: min(340px, var(--popover-room, 340px));
  padding: 4px;
  border: 1px solid var(--pop-line);
  border-radius: var(--pop-r);
  background: var(--pop);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.22);
  color: var(--f-text);
  font-size: var(--f-size);
}

.field-list__scrim {
  position: fixed;
  inset: 0;
  z-index: var(--z-modal);
  background: rgb(0 0 0 / 0.55);
}

.field-list--sheet {
  position: fixed;
  inset: auto 0 0;
  z-index: var(--z-modal);
  max-width: none;
  max-height: 80vh;
  padding: 8px 8px 16px;
  border-width: 1px 0 0;
  border-radius: var(--pop-sheet-r, 12px) var(--pop-sheet-r, 12px) 0 0;
}

.field-list__head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-left: 8px;
  color: var(--f-label);
}

.field-list__link {
  @include f.link;
}

.field-list__close {
  @include f.clear;

  width: 44px;
  height: 44px;
}

.field-list__search {
  @include f.box;
  @include f.input;

  flex: none;
  height: 28px;
  margin: 0 0 4px;
  padding: 0 8px;
  background: var(--f-bg);
  color: var(--f-text);

  &:focus-visible {
    @include f.focus(-2px);
  }
}

.field-list__note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 6px 8px;
  color: var(--f-label);
}

.field-list__skeleton {
  width: 100%;
  height: 12px;
  border-radius: 3px;
  background: var(--pop-hover);
}

.field-list__skeleton--short {
  width: 70%;
}

.field-list__list {
  min-height: 0;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow-y: auto;

  // The marked row shows where the focus is.
  &:focus {
    outline: none;
  }

  &:focus-visible .field-list__option[data-active='true'] {
    @include f.focus(-2px);
  }
}

.field-list__option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: var(--pop-row);
  padding: 0 8px;
  border-radius: var(--f-r);
  cursor: pointer;

  &[data-active='true'] {
    background: var(--pop-hover);
  }
}

.field-list__option--on {
  --f-label: var(--f-label-hover);

  background: var(--pop-on, none);
  color: var(--pop-on-text, inherit);
}

// Under the pointer or the keys it keeps its filling; the ring tells it is active.
.field-list__option--on[data-active='true'] {
  background: var(--pop-on, var(--pop-hover));
  box-shadow: var(--pop-on-active, none);
}

.field-list__option--on .field-list__name {
  font-weight: 600;
}

.field-list__mark {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 16px;
  height: 16px;
  color: var(--f-on-text);
}

.field-list__mark--box {
  border: 1px solid var(--f-line);
  border-radius: var(--f-mark-r, 3px);
  background: var(--f-bg);
}

.field-list__mark--on {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}

.field-list__name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.field-list__hint {
  overflow: hidden;
  max-width: 50%;
  color: var(--f-label);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.field-list__count {
  @include f.count;

  color: var(--f-label);
}

.field-list__group {
  padding: 6px 8px 2px;
  color: var(--f-label);
  font-size: 11px;
  font-weight: 600;
}

.field-list__remove {
  @include f.clear;
}

.field-list__not {
  flex: none;
  height: 20px;
  padding: 0 6px;
  border: 1px solid var(--f-line);
  border-radius: 3px;
  color: var(--f-label);
  font-size: 11px;

  &:hover {
    --f-label: var(--f-label-hover);

    background: var(--f-hover);
  }
}

.field-list__not--on {
  @include f.box-on;

  font-weight: 600;
}

@media (max-width: 639px) {
  .field-list__title {
    color: var(--f-text);
    font-size: 15px;
    font-weight: 600;
  }

  .field-list__option {
    gap: 12px;
    min-height: 44px;
    font-size: 15px;
  }

  .field-list__search {
    height: 44px;
  }

  .field-list__not {
    height: 36px;
    min-width: 44px;
    font-size: 13px;
  }
}
</style>
