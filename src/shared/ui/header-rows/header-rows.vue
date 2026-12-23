<script lang="ts" setup>
import { nextTick, ref } from 'vue'
import { TextField } from '../fields'
import { IconSvg } from '../icon-svg'

// HTTP headers as rows of name and value: a proxy rule's answer, a replayed
// request. The rows are a list, so a name can be typed in several steps.
type HeaderRow = { name: string; value: string }

type Props = {
  modelValue: HeaderRow[]
  error?: string
  readOnly?: boolean
  // The page refuses a name with a space at an end, others trim it.
  exact?: boolean
}

const props = withDefaults(defineProps<Props>(), { error: '' })
const emit = defineEmits<{ 'update:modelValue': [value: HeaderRow[]] }>()

const root = ref<HTMLElement | null>(null)

const update = (i: number, part: Partial<HeaderRow>) =>
  emit(
    'update:modelValue',
    props.modelValue.map((row, j) => (j === i ? { ...row, ...part } : row))
  )

const focusName = async (i: number) => {
  await nextTick()
  const names = root.value?.querySelectorAll<HTMLInputElement>('[data-header-name]')
  const target = names?.[Math.min(i, names.length - 1)]
  ;(target ?? root.value?.querySelector<HTMLElement>('.rule-link'))?.focus()
}

const add = () => {
  emit('update:modelValue', [...props.modelValue, { name: '', value: '' }])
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

const isBad = (row: HeaderRow) =>
  !!props.error &&
  (row.name.trim() ? /[\s:]/.test(props.exact ? row.name : row.name.trim()) : !!row.value)
</script>

<template>
  <div
    ref="root"
    class="header-rows"
    role="group"
    aria-label="Headers"
  >
    <span class="rule-field__label">Headers <span class="rule-field__opt">{{ modelValue.length }}</span></span>
    <div
      v-for="(row, i) in modelValue"
      :key="i"
      class="header-rows__row"
    >
      <TextField
        hide-label
        mono
        :label="`Header ${i + 1} name`"
        :model-value="row.name"
        :invalid="isBad(row)"
        :readonly="readOnly"
        placeholder="Header"
        data-header-name
        spellcheck="false"
        autocomplete="off"
        @update:model-value="update(i, { name: $event })"
      />
      <div class="header-rows__value">
        <TextField
          hide-label
          mono
          :label="`Header ${i + 1} value`"
          :model-value="row.value"
          :readonly="readOnly"
          placeholder="Value"
          spellcheck="false"
          autocomplete="off"
          @update:model-value="update(i, { value: $event })"
        />
      </div>
      <button
        v-if="!readOnly"
        type="button"
        class="rule-icon"
        :aria-label="`Remove header ${row.name || i + 1}`"
        @click="remove(i)"
      >
        <IconSvg
          name="times"
          size="sm"
        />
      </button>
    </div>
    <p
      v-if="error"
      class="rule-field__error"
      role="alert"
    >
      <span><IconSvg
        name="alert"
        size="sm"
      /> {{ error }}</span>
    </p>
    <button
      v-if="!readOnly"
      type="button"
      class="rule-link"
      @click="add"
    >
      <IconSvg
        name="plus"
        size="sm"
      /> Add header
    </button>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;

.header-rows {
  @apply flex flex-col gap-2 min-w-0;
}

.header-rows__row {
  @apply grid gap-2 items-center;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr) auto;

  // Phones: the value under the name, both readable.
  @media (max-width: 639px) {
    grid-template-columns: minmax(0, 1fr) auto;

    .header-rows__value {
      @apply col-span-2 row-start-2;
    }
  }
}

.header-rows__value {
  @apply min-w-0;
}
</style>
