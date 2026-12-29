<script lang="ts" setup>
import type { ProxyRuleInput, ProxyRuleMethod } from '@/entities/http-dump'
import { MOCK_METHODS, MockConditions, type MockCondition } from '@/entities/mock-server'
import { SelectField, TextField } from '@/shared/ui'

// «When a call matches»: method, host, path, the name of the rule and the mocks'
// conditions.
type Props = {
  rule: ProxyRuleInput
  errors: Record<string, string>
  // Conditions the captured request can give the rule.
  offers?: MockCondition[]
  readOnly?: boolean
}

defineProps<Props>()
const emit = defineEmits<{ patch: [part: Partial<ProxyRuleInput>] }>()

const METHODS = MOCK_METHODS.map((value) => ({ value }))
</script>

<template>
  <h3 class="rule-editor__section">
    When a call matches
  </h3>
  <div class="rule-editor__row">
    <div class="proxy-match__method">
      <SelectField
        id="proxy-f-method"
        label="Method"
        size="md"
        mono
        :options="METHODS"
        :model-value="rule.method"
        :disabled="readOnly"
        @update:model-value="emit('patch', { method: $event as ProxyRuleMethod })"
      />
    </div>
    <div class="rule-field--grow">
      <TextField
        id="proxy-f-host"
        label="Host"
        label-note="empty: every host"
        mono
        :model-value="rule.host"
        :error="errors.host"
        placeholder="api.stripe.com"
        spellcheck="false"
        autocomplete="off"
        aria-describedby="proxy-hint-target"
        @update:model-value="emit('patch', { host: $event })"
      />
    </div>
    <div class="rule-field--grow">
      <TextField
        id="proxy-f-path"
        label="Path"
        mono
        :model-value="rule.path"
        :error="errors.path"
        placeholder="/v1/charges"
        spellcheck="false"
        autocomplete="off"
        aria-describedby="proxy-hint-target"
        @update:model-value="emit('patch', { path: $event })"
      />
    </div>
  </div>
  <p
    id="proxy-hint-target"
    class="rule-field__hint"
  >
    <code>*</code> is any text: <code>*.stripe.com</code>. <code>{id}</code> is one part of a path,
    <code>*</code> at its end is the rest. The query string is not looked at.
  </p>
  <TextField
    id="proxy-f-name"
    label="Name"
    label-note="optional"
    placeholder="Stripe is down"
    autocomplete="off"
    :model-value="rule.name"
    @update:model-value="emit('patch', { name: $event })"
  />
  <MockConditions
    :model-value="rule.conditions"
    :errors="errors"
    :offers="offers"
    :read-only="readOnly"
    @update:model-value="emit('patch', { conditions: $event })"
  />
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;
@use 'src/shared/ui/rule-kit/rule-editor' as *;

.proxy-match__method {
  @apply sm:w-32;
}
</style>
