<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import type { ProxyRuleInput } from '@/entities/http-dump'
import {
  formatJson,
  insertAt,
  MockTemplateHelpers,
  MockTemplatePreview
} from '@/entities/mock-server'
import { NumberField, SwitchField, TextArea } from '@/shared/ui'
import { HeaderRows } from '@/shared/ui/header-rows'
import { asMockRule } from '../../lib'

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
const setTemplate = (template: boolean) =>
  emit('patch', { template, ...(template ? {} : { seed: 0 }) })

const body = ref<InstanceType<typeof TextArea> | null>(null)
const insertIntoBody = (snippet: string) =>
  body.value?.insert((text, start, end) => insertAt(text, start, end, snippet))
</script>

<template>
  <div class="rule-editor__row">
    <NumberField
      id="proxy-f-status"
      label="Status"
      short
      :model-value="rule.status"
      :error="errors.status"
      @update:model-value="emit('patch', { status: $event ?? Number.NaN })"
    />
    <div
      class="proxy-answer__chips rule-editor__beside"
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
  <HeaderRows
    v-model="rows"
    :error="errors.headers"
    :read-only="readOnly"
  />

  <TextArea
    id="proxy-f-body"
    ref="body"
    label="Body"
    mono
    rows="6"
    spellcheck="false"
    :model-value="rule.body"
    :error="errors.body"
    @update:model-value="emit('patch', { body: $event })"
  >
    <template #action>
      <button
        v-if="canFormat"
        type="button"
        class="rule-link"
        @click="emit('patch', { body: formatted || rule.body })"
      >
        Format JSON
      </button>
    </template>
  </TextArea>

  <div class="rule-editor__row">
    <SwitchField
      class="rule-editor__switch"
      label="Template"
      described-by="proxy-hint-template"
      :model-value="rule.template"
      @update:model-value="setTemplate"
    />
    <NumberField
      v-if="rule.template"
      id="proxy-f-seed"
      label="Seed"
      short
      :model-value="rule.seed"
      :error="errors.seed"
      @update:model-value="emit('patch', { seed: $event ?? Number.NaN })"
    />
  </div>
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
  @apply flex flex-wrap items-center gap-1.5;
}
</style>
