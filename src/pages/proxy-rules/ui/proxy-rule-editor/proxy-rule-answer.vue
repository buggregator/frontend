<script lang="ts" setup>
import { computed, nextTick, ref, watch } from 'vue'
import type { ProxyRuleInput } from '@/entities/http-dump'
import {
  formatJson,
  insertAt,
  MockTemplateHelpers,
  MockTemplatePreview
} from '@/entities/mock-server'
import { IconSvg } from '@/shared/ui'
import { HeaderRows } from '@/shared/ui/header-rows'
import { asMockRule } from '../../lib'
import { errorId, valueOf } from './field'
import ProxyNumberField from './proxy-number-field.vue'

// The answer of a rule that answers itself: status, headers, body and the
// mocks' templates.
type Props = { rule: ProxyRuleInput; errors: Record<string, string>; readOnly?: boolean }

const props = defineProps<Props>()
// `twice`: a header name given in two rows ('' = none). The rule keeps headers
// by name, so it cannot tell: the editor refuses to save it.
const emit = defineEmits<{ patch: [part: Partial<ProxyRuleInput>]; twice: [name: string] }>()

const STATUS_CHIPS = [200, 401, 404, 422, 429, 500, 502, 503, 504]

// Rows while they are typed; the rule keeps an object. The editor is mounted
// anew for another rule.
const rows = ref(Object.entries(props.rule.headers).map(([name, value]) => ({ name, value })))
const twice = computed(() => {
  const names = rows.value.map((r) => r.name.trim().toLowerCase()).filter(Boolean)
  return names.find((n, i) => names.indexOf(n) !== i) ?? ''
})
// Mounted anew after another action: the rows start from the rule, without doubles.
emit('twice', twice.value)
watch(rows, (list) => {
  const headers: Record<string, string> = {}
  list.forEach(({ name, value }) => {
    if (name || value) headers[name.trim()] = value
  })
  emit('twice', twice.value)
  emit('patch', { headers })
})

const formatted = computed(() => formatJson(props.rule.body))
const canFormat = computed(
  () =>
    !props.readOnly &&
    !props.rule.template &&
    !!formatted.value &&
    formatted.value !== props.rule.body
)

// A seed left half-typed is dropped with the template: the field hides.
const toggleTemplate = () => {
  const template = !props.rule.template
  emit('patch', { template, ...(template ? {} : { seed: 0 }) })
}

const bodyField = ref<HTMLTextAreaElement | null>(null)
const insertIntoBody = async (snippet: string) => {
  const el = bodyField.value
  const { text, caret } = insertAt(
    props.rule.body,
    el?.selectionStart ?? null,
    el?.selectionEnd ?? null,
    snippet
  )
  emit('patch', { body: text })
  await nextTick()
  el?.focus()
  el?.setSelectionRange(caret, caret)
}
</script>

<template>
  <div class="rule-editor__row">
    <ProxyNumberField
      name="status"
      label="Status"
      :model-value="rule.status"
      :errors="errors"
      @update:model-value="emit('patch', { status: $event })"
    />
    <div
      class="proxy-answer__chips"
      role="group"
      aria-label="Common status codes"
    >
      <button
        v-for="s in STATUS_CHIPS"
        :key="s"
        type="button"
        class="rule-chip"
        :aria-pressed="rule.status === s"
        @click="emit('patch', { status: s })"
      >
        {{ s }}
      </button>
    </div>
  </div>
  <p
    v-if="errors.status"
    :id="errorId(errors, 'status')"
    class="rule-field__error"
  >
    <span><IconSvg
      name="alert"
      size="sm"
    /> {{ errors.status }}</span>
  </p>

  <HeaderRows
    v-model="rows"
    :error="errors.headers"
    :read-only="readOnly"
  />

  <div class="rule-field">
    <div class="rule-field__label">
      <label for="proxy-f-body">Body</label>
      <button
        v-if="canFormat"
        type="button"
        class="rule-link"
        @click="emit('patch', { body: formatted || rule.body })"
      >
        Format JSON
      </button>
    </div>
    <textarea
      id="proxy-f-body"
      ref="bodyField"
      class="rule-input rule-input--mono proxy-answer__body"
      :class="{ 'rule-input--error': errors.body }"
      :value="rule.body"
      rows="6"
      spellcheck="false"
      :aria-invalid="errors.body ? 'true' : undefined"
      :aria-describedby="errorId(errors, 'body')"
      @input="emit('patch', { body: valueOf($event) })"
    />
    <p
      v-if="errors.body"
      :id="errorId(errors, 'body')"
      class="rule-field__error"
    >
      <span><IconSvg
        name="alert"
        size="sm"
      /> {{ errors.body }}</span>
    </p>
  </div>

  <div class="rule-editor__row">
    <div class="rule-field">
      <span
        id="proxy-f-template"
        class="rule-field__label"
      >Template</span>
      <button
        type="button"
        role="switch"
        class="rule-switch"
        :aria-checked="rule.template"
        aria-labelledby="proxy-f-template"
        aria-describedby="proxy-hint-template"
        @click="toggleTemplate"
      >
        <span class="rule-switch__track"><span class="rule-switch__knob" /></span>
        {{ rule.template ? 'On' : 'Off' }}
      </button>
    </div>
    <ProxyNumberField
      v-if="rule.template"
      name="seed"
      label="Seed"
      :model-value="rule.seed"
      :errors="errors"
      @update:model-value="emit('patch', { seed: $event })"
    />
  </div>
  <p
    v-if="errors.seed"
    :id="errorId(errors, 'seed')"
    class="rule-field__error"
  >
    <span><IconSvg
      name="alert"
      size="sm"
    /> {{ errors.seed }}</span>
  </p>
  <p
    id="proxy-hint-template"
    class="rule-field__hint"
  >
    <template v-if="rule.template">
      The body and header values can use the request and fake data:
      <code v-pre>{{ body "amount" }}</code>, <code v-pre>{{ fake "email" | json }}</code>. Seed 0 gives new data on every request.
    </template>
    <template v-else>
      Off: the body is sent as written. On: it can use request values and fake data.
    </template>
  </p>
  <template v-if="rule.template">
    <MockTemplateHelpers
      v-if="!readOnly"
      @insert="insertIntoBody"
    />
    <MockTemplatePreview
      :rule="asMockRule(rule)"
      prefix=""
    />
  </template>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;
@use 'src/shared/ui/rule-kit/rule-editor' as *;

.proxy-answer__chips {
  @apply flex flex-wrap gap-1.5;
}

.proxy-answer__body {
  @apply h-auto py-2 resize-y;
}
</style>
