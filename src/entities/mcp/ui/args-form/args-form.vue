<script lang="ts" setup>
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import { CodeArea, SegmentedControl, SelectField, TextArea, TextField } from '@/shared/ui'
import type { ArgsEditor } from '../../lib/args-editor'

// What goes along with a call: a field for each argument, or the whole as
// JSON. `what`: «tool», «question».
const props = defineProps<{ editor: ArgsEditor; what: string; label: string }>()

const WAYS = [{ value: 'form' as const, label: 'Form' }, { value: 'json' as const, label: 'JSON' }]
const root = useTemplateRef<HTMLElement>('root')
const noteId = useId()
const isHeld = ref(false)
const isJson = computed(() => props.editor.state.mode === 'json')

const focusWrong = async () => {
  await nextTick()
  root.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}
const switchTo = (mode: 'form' | 'json') => {
  isHeld.value = !props.editor.switchTo(mode)
  if (isHeld.value) focusWrong()
}
const hasError = computed(() => !!props.editor.jsonError || props.editor.fields.some(({ error }) => error))
const linesOf = (text: string) => Math.min(8, text.split('\n').length)
defineExpose({ focusWrong })
</script>

<template>
  <div
    ref="root"
    class="args-form"
    role="group"
    :aria-label="label"
  >
    <div class="args-form__head">
      <span class="args-form__label">{{ label }}</span>
      <SegmentedControl
        v-if="editor.drawn.fields"
        size="sm"
        :options="WAYS"
        :model-value="editor.state.mode"
        label="How to write them"
        test-prefix="mcp-args-"
        @update:model-value="switchTo"
      />
    </div>
    <p
      v-if="isHeld && hasError"
      class="args-form__error"
      role="alert"
    >
      First put right what is marked: it would be lost on the way.
    </p>
    <p
      v-if="!editor.drawn.fields"
      class="args-form__note"
      data-test="mcp-args-why"
    >
      {{ editor.drawn.why }} So write them as JSON.
    </p>

    <template v-if="isJson">
      <CodeArea
        :model-value="editor.state.json"
        :label="`${label}, as JSON`"
        :invalid="!!editor.jsonError"
        :described-by="editor.jsonError ? noteId : undefined"
        data-test="mcp-args-text"
        @update:model-value="editor.setJson"
      />
      <p
        v-if="editor.jsonError"
        :id="noteId"
        class="args-form__error"
      >
        {{ editor.jsonError }}
      </p>
    </template>
    <template v-else>
      <p
        v-if="!editor.fields.length"
        class="args-form__note"
      >
        This {{ what }} takes nothing.
      </p>
      <template
        v-for="field in editor.fields"
        :key="field.name"
      >
        <SelectField
          v-if="field.kind === 'choice'"
          size="md"
          :label="field.isRequired ? field.name : `${field.name}, optional`"
          :options="field.options"
          :any-label="field.isRequired ? undefined : 'Left out'"
          :hint="field.hint"
          :error="field.error"
          :model-value="field.text"
          :data-arg="field.name"
          @update:model-value="editor.type(field, $event)"
        />
        <TextField
          v-else-if="field.kind === 'number' || field.kind === 'integer'"
          :label="field.name"
          :label-note="field.isRequired ? '' : 'optional'"
          :hint="field.hint"
          :error="field.error"
          :model-value="field.text"
          inputmode="decimal"
          autocomplete="off"
          mono
          :data-arg="field.name"
          @update:model-value="editor.type(field, $event)"
        />
        <TextArea
          v-else
          :label="field.name"
          :label-note="field.isRequired ? '' : 'optional'"
          :hint="field.hint"
          :error="field.error"
          :model-value="field.text"
          :rows="field.kind === 'json' ? Math.max(3, linesOf(field.text)) : linesOf(field.text)"
          :mono="field.kind === 'json'"
          autocomplete="off"
          spellcheck="false"
          :data-arg="field.name"
          @update:model-value="editor.type(field, $event)"
        />
      </template>
      <p
        v-if="editor.others.length"
        class="args-form__note"
        data-test="mcp-args-others"
      >
        Sent too, as written in JSON: <code>{{ editor.others.join(', ') }}</code>
      </p>
    </template>
  </div>
</template>

<style lang="scss" scoped>
.args-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;

  code {
    @apply font-mono;

    font-size: 12px;
    overflow-wrap: anywhere;
  }
}

.args-form__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
}

.args-form__label {
  font-weight: 600;
}

.args-form__note {
  color: var(--text-3);
  font-size: 12.5px;
}

.args-form__error {
  color: var(--err);
  font-size: 12.5px;
  overflow-wrap: anywhere;
}
</style>
