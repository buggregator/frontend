<script lang="ts" setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import type { ProxyRuleInput } from '@/entities/http-dump'
import { useRuleDraft } from '@/shared/lib/rules'
import { SegmentedControl, IconSvg } from '@/shared/ui'
import { ACTIONS, validateProxyRule } from '../../lib'
import { errorId } from './field'
import ProxyNumberField from './proxy-number-field.vue'
import ProxyRuleAnswer from './proxy-rule-answer.vue'
import ProxyRuleMatch from './proxy-rule-match.vue'

// The proxy rule editor: what it matches, what the proxy does, how slowly and
// how often. The parent mounts it anew for another rule.
type Props = {
  initial: ProxyRuleInput
  title: string
  // An existing rule: Delete is offered.
  existing?: boolean
  readOnly?: boolean
  save: (input: ProxyRuleInput) => Promise<unknown>
}

const props = defineProps<Props>()
const emit = defineEmits<{ close: []; saved: []; remove: []; duplicate: [] }>()

const twiceHeader = ref('')
const validate = (input: ProxyRuleInput) => ({
  ...validateProxyRule(input),
  ...(input.action === 'respond' && twiceHeader.value
    ? { headers: `Header “${twiceHeader.value}” is set twice.` }
    : {})
})

const {
  draft,
  errors,
  formError,
  saving,
  open,
  submit: trySave
} = useRuleDraft<ProxyRuleInput>({
  save: (input) => props.save(input),
  validate
})
// A copy: the form never changes the rule it was opened with.
open(JSON.parse(JSON.stringify(props.initial)) as ProxyRuleInput)
const rule = computed(() => draft.value as ProxyRuleInput)
const patch = (part: Partial<ProxyRuleInput>) => {
  draft.value = { ...rule.value, ...part }
}

const action = computed({ get: () => rule.value.action, set: (value) => patch({ action: value }) })
const actionHint = computed(() => ACTIONS.find((a) => a.value === action.value)?.hint)

const root = ref<HTMLElement | null>(null)
const submit = async () => {
  if (props.readOnly) return
  if (await trySave()) {
    emit('saved')
    return
  }
  await nextTick()
  root.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}

onMounted(() => {
  root.value?.querySelector<HTMLElement>('h2[tabindex]')?.focus()
})
</script>

<template>
  <form
    ref="root"
    class="rule-editor"
    novalidate
    data-test="proxy-rule-editor"
    @submit.prevent="submit"
  >
    <div class="rule-editor__head">
      <button
        type="button"
        class="rule-btn rule-btn--ghost"
        @click="emit('close')"
      >
        <IconSvg
          name="arrow-left"
          size="sm"
        /> Requests
      </button>
      <span class="rule-editor__spacer" />
      <h2
        class="rule-editor__title"
        tabindex="-1"
      >
        {{ title }}
      </h2>
    </div>

    <div class="rule-editor__scroll">
      <div
        v-if="readOnly"
        class="rule-callout rule-callout--yaml"
      >
        <span><b>From buggregator.yaml.</b> Change it in the file and restart the server, or make an
          editable copy: it runs after the yaml rules.</span>
        <button
          type="button"
          class="rule-btn"
          @click="emit('duplicate')"
        >
          Duplicate as new rule
        </button>
      </div>
      <div
        v-if="formError"
        class="rule-callout"
        role="alert"
      >
        <span><b>Couldn't save.</b> {{ formError }}</span>
      </div>

      <fieldset
        class="rule-editor__body"
        :disabled="readOnly"
      >
        <div class="rule-editor__row">
          <div class="rule-field rule-field--grow">
            <label
              class="rule-field__label"
              for="proxy-f-name"
            >Name <span class="rule-field__opt">optional</span></label>
            <input
              id="proxy-f-name"
              class="rule-input"
              autocomplete="off"
              :value="rule.name"
              @input="patch({ name: ($event.target as HTMLInputElement).value })"
            >
          </div>
          <div class="rule-field">
            <span
              id="proxy-f-enabled"
              class="rule-field__label"
            >Enabled</span>
            <button
              type="button"
              role="switch"
              class="rule-switch"
              :aria-checked="rule.enabled"
              aria-labelledby="proxy-f-enabled"
              @click="patch({ enabled: !rule.enabled })"
            >
              <span class="rule-switch__track"><span class="rule-switch__knob" /></span>
              {{ rule.enabled ? 'On' : 'Off' }}
            </button>
          </div>
        </div>

        <ProxyRuleMatch
          :rule="rule"
          :errors="errors"
          :read-only="readOnly"
          @patch="patch"
        />

        <h3
          id="proxy-f-action"
          class="rule-editor__section"
        >
          The proxy does
        </h3>
        <SegmentedControl
          v-model="action"
          :options="ACTIONS"
          variant="outline"
          aria-labelledby="proxy-f-action"
          test-prefix="proxy-action-"
        />
        <p class="rule-field__hint">
          {{ actionHint }}
        </p>

        <ProxyRuleAnswer
          v-if="rule.action === 'respond'"
          :rule="rule"
          :errors="errors"
          :read-only="readOnly"
          @twice="twiceHeader = $event"
          @patch="patch"
        />

        <h3 class="rule-editor__section">
          How slowly and how often
        </h3>
        <div class="rule-editor__row">
          <ProxyNumberField
            name="delay_ms"
            label="Delay"
            unit="ms"
            :model-value="rule.delay_ms"
            :errors="errors"
            @update:model-value="patch({ delay_ms: $event })"
          />
          <ProxyNumberField
            name="jitter_ms"
            label="Random extra, up to"
            unit="ms"
            :model-value="rule.jitter_ms"
            :errors="errors"
            @update:model-value="patch({ jitter_ms: $event })"
          />
          <ProxyNumberField
            name="probability"
            label="Chance"
            unit="%"
            :model-value="rule.probability"
            :errors="errors"
            @update:model-value="patch({ probability: $event })"
          />
        </div>
        <template
          v-for="key in ['delay_ms', 'jitter_ms', 'probability']"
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
        <p class="rule-field__hint">
          Below 100 %, the other requests go on to the next rule that matches, or to the real API.
        </p>
      </fieldset>
    </div>

    <div class="rule-editor__foot">
      <button
        v-if="existing && !readOnly"
        type="button"
        class="rule-btn rule-btn--danger"
        data-test="proxy-rule-delete"
        @click="emit('remove')"
      >
        Delete
      </button>
      <span class="rule-editor__spacer" />
      <button
        type="button"
        class="rule-btn"
        @click="emit('close')"
      >
        {{ readOnly ? 'Close' : 'Cancel' }}
      </button>
      <button
        v-if="!readOnly"
        type="submit"
        class="rule-btn rule-btn--primary"
        :disabled="saving"
        :aria-busy="saving"
        data-test="proxy-rule-save"
      >
        {{ saving ? 'Saving…' : existing ? 'Save rule' : 'Create rule' }}
      </button>
    </div>
  </form>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;
@use 'src/shared/ui/rule-kit/rule-editor' as *;
</style>
