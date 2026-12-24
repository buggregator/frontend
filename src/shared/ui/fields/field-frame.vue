<script lang="ts" setup>
import { computed, useId, useSlots } from 'vue'
import { IconSvg } from '../icon-svg'

// The form's part of a field: label above, hint or error under it. Without
// them (a field in a bar) the frame takes no part in the layout. It stays in
// the page all the same: an error that appears must not remount the input.
type Props = {
  label?: string
  // Quiet words beside the label: «optional».
  labelNote?: string
  controlId?: string
  // #hint: a hint with code in it.
  hint?: string
  error?: string
}
const props = defineProps<Props>()
const slots = useSlots()

const uid = useId()
const hasNote = computed(() => !!(props.error || props.hint || slots.hint))
const isBare = computed(() => !props.label && !hasNote.value)
const describedBy = computed(() => (hasNote.value ? `${uid}-note` : undefined))
</script>

<template>
  <div
    class="field-frame"
    :class="{ 'field-frame--bare': isBare }"
  >
    <div
      v-if="label"
      class="field-frame__head"
    >
      <label
        class="field-frame__label"
        :for="controlId"
      >{{ label
      }}<span
        v-if="labelNote"
        class="field-frame__label-note"
      >{{ ` ${labelNote}` }}</span></label>
      <!-- An action of the field: «Format JSON». -->
      <slot name="action" />
    </div>
    <slot :described-by="describedBy" />
    <p
      v-if="error"
      :id="describedBy"
      class="field-frame__note field-frame__note--error"
    >
      <IconSvg
        name="alert"
        size="sm"
      />{{ error }}
    </p>
    <p
      v-else-if="hasNote"
      :id="describedBy"
      class="field-frame__note"
    >
      <slot name="hint">
        {{ hint }}
      </slot>
    </p>
  </div>
</template>

<style lang="scss" scoped>
.field-frame {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.field-frame--bare {
  display: contents;
}

.field-frame__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.field-frame__label {
  color: var(--f-name, var(--f-label));
  font-size: var(--f-size);
  font-weight: var(--f-name-weight, 500);
}

.field-frame__label-note {
  font-weight: 400;
}

.field-frame__note {
  margin: 0;
  color: var(--f-label);
  font-size: 12px;
}

.field-frame__note--error {
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--f-err);
}
</style>
