<script lang="ts" setup>
import type { ProxyRuleInput, ProxyRuleMethod } from '@/entities/http-dump'
import { MOCK_METHODS, MockConditions } from '@/entities/mock-server'
import { IconSvg } from '@/shared/ui'
import { errorId, valueOf } from './field'

// «When a request matches»: method, host, path and the mocks' conditions.
type Props = { rule: ProxyRuleInput; errors: Record<string, string>; readOnly?: boolean }

defineProps<Props>()
const emit = defineEmits<{ patch: [part: Partial<ProxyRuleInput>] }>()
</script>

<template>
  <h3 class="rule-editor__section">
    When a request matches
  </h3>
  <div class="rule-editor__row proxy-match__row">
    <div class="rule-field">
      <label
        class="rule-field__label"
        for="proxy-f-method"
      >Method</label>
      <select
        id="proxy-f-method"
        class="rule-input rule-input--select rule-input--mono"
        :value="rule.method"
        @change="emit('patch', { method: valueOf($event) as ProxyRuleMethod })"
      >
        <option
          v-for="m in MOCK_METHODS"
          :key="m"
          :value="m"
        >
          {{ m }}
        </option>
      </select>
    </div>
    <div class="rule-field rule-field--grow">
      <label
        class="rule-field__label"
        for="proxy-f-host"
      >Host <span class="rule-field__opt">empty = every host</span></label>
      <input
        id="proxy-f-host"
        class="rule-input rule-input--mono"
        :class="{ 'rule-input--error': errors.host }"
        :value="rule.host"
        placeholder="api.stripe.com"
        spellcheck="false"
        autocomplete="off"
        :aria-invalid="errors.host ? 'true' : undefined"
        :aria-describedby="errorId(errors, 'host') ?? 'proxy-hint-target'"
        @input="emit('patch', { host: valueOf($event) })"
      >
    </div>
    <div class="rule-field rule-field--grow">
      <label
        class="rule-field__label"
        for="proxy-f-path"
      >Path</label>
      <input
        id="proxy-f-path"
        class="rule-input rule-input--mono"
        :class="{ 'rule-input--error': errors.path }"
        :value="rule.path"
        placeholder="/v1/charges"
        spellcheck="false"
        autocomplete="off"
        :aria-invalid="errors.path ? 'true' : undefined"
        :aria-describedby="errorId(errors, 'path') ?? 'proxy-hint-target'"
        @input="emit('patch', { path: valueOf($event) })"
      >
    </div>
  </div>
  <template
    v-for="key in ['host', 'path']"
    :key="key"
  >
    <p
      v-if="errors[key]"
      :id="errorId(errors, key)"
      class="rule-field__error"
    >
      <span><IconSvg
        name="alert"
        size="sm"
      /> {{ errors[key] }}</span>
    </p>
  </template>
  <p
    id="proxy-hint-target"
    class="rule-field__hint"
  >
    Host: <code>*</code> is any text, as in <code>*.stripe.com</code>. Path: <code>{id}</code> is
    one segment, <code>*</code> at the end is the rest; the query string is ignored.
  </p>
  <MockConditions
    :model-value="rule.conditions"
    :errors="errors"
    :read-only="readOnly"
    @update:model-value="emit('patch', { conditions: $event })"
  />
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;
@use 'src/shared/ui/rule-kit/rule-editor' as *;

.proxy-match__row {
  @apply items-start;
}
</style>
