<script lang="ts" setup>
import { computed, useId } from 'vue'
import { IconSvg } from '../icon-svg'

// The form's part of a field: label above, hint or error under it. Without
// them (a field in a bar) it draws only the field.
const props = defineProps<{ label?: string; controlId?: string; hint?: string; error?: string }>()

const uid = useId()
const note = computed(() => props.error || props.hint)
const describedBy = computed(() => (note.value ? `${uid}-note` : undefined))
</script>

<template>
  <div
    v-if="label || note"
    class="field-frame"
  >
    <label
      v-if="label"
      class="field-frame__label"
      :for="controlId"
    >{{ label }}</label>
    <slot :described-by="describedBy" />
    <p
      v-if="note"
      :id="describedBy"
      class="field-frame__note"
      :class="{ 'field-frame__note--error': error }"
    >
      <IconSvg
        v-if="error"
        name="alert"
        size="sm"
      />{{ note }}
    </p>
  </div>
  <slot
    v-else
    :described-by="undefined"
  />
</template>

<style lang="scss" scoped>
@use 'src/assets/field-tokens' as f;

.field-frame {
  @include f.tokens;

  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.field-frame__label {
  color: var(--f-label);
  font-size: 12px;
  font-weight: 500;
}

.field-frame__note {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  color: var(--f-label);
  font-size: 12px;
}

.field-frame__note--error {
  color: var(--f-err);
}
</style>
