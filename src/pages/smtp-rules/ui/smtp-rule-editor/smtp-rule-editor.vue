<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, useId } from 'vue'
import {
  CONDITION_FIELDS,
  CONDITION_OPS,
  clientSees,
  codeMeaning,
  opTakesValue,
  QUICK_CODES,
  smtpTalk,
  SmtpTalk,
  stageInfo,
  neededStage,
  useSmtpRuleEditor,
  type SmtpConditionField,
  type SmtpRuleAction,
  type SmtpRuleInput
} from '@/entities/smtp'
import type { ServerEvent } from '@/shared/types'
import { SegmentedControl } from '@/shared/ui'
import { SmtpRuleCheck } from '../smtp-rule-check'
import { SmtpStageStepper } from '../smtp-stage-stepper'

// The SMTP rule editor (#531, design A): stage strip, conditions, the reply,
// what the client will see, and the check against the stored mails. The
// state and its rules live in useSmtpRuleEditor.
type Props = {
  initial: SmtpRuleInput
  title: string
  backLabel?: string
  // an existing rule (Delete is offered)
  existing?: boolean
  readOnly?: boolean
  // «Made from a mail: …»
  madeFrom?: string
  projects?: string[]
  events: ServerEvent<unknown>[]
  save: (input: SmtpRuleInput) => Promise<unknown>
}

const props = withDefaults(defineProps<Props>(), {
  backLabel: 'Replies',
  madeFrom: '',
  projects: () => []
})

const emit = defineEmits<{ close: []; saved: []; remove: []; duplicate: [] }>()

const editor = useSmtpRuleEditor((input) => props.save(input))
const { errors, formError, saving, canSave } = editor
// A copy: the form never changes the rule it was opened with.
editor.open(JSON.parse(JSON.stringify(props.initial)) as SmtpRuleInput)
const draft = computed(() => editor.draft.value as SmtpRuleInput)

const id = useId()
const root = ref<HTMLElement | null>(null)

const ANSWERS = [
  { value: 'reply' as const, label: 'Reply with error' },
  { value: 'disconnect' as const, label: 'Drop connection' },
  { value: 'accept' as const, label: 'Accept after delay' }
]
const action = computed({
  get: () => draft.value.action,
  set: (v: SmtpRuleAction) => {
    draft.value.action = v
    if (v === 'reply' && !draft.value.reply.code) editor.pickCode(451)
  }
})

const projectOptions = computed(() => {
  const list = [...props.projects]
  if (draft.value.project && !list.includes(draft.value.project)) list.push(draft.value.project)
  return list
})

const fieldsFor = computed(() => CONDITION_FIELDS)
const fixLabel = computed(() => `Switch to ${stageInfo(neededStage(draft.value.conditions)).label}`)

const tempCodes = QUICK_CODES.filter((q) => q.code < 500)
const permCodes = QUICK_CODES.filter((q) => q.code >= 500)

const talk = computed(() =>
  smtpTalk({
    stage: draft.value.stage,
    action: draft.value.action,
    reply: clientSees({ ...draft.value, delay_ms: 0 }),
    from: draft.value.conditions.find((c) => c.field === 'from' && c.op === 'equals')?.value,
    to: draft.value.conditions.find((c) => c.field === 'to' && c.op === 'equals')?.value,
    delayMs: draft.value.delay_ms
  })
)

const setNumber = (key: 'delay_ms' | 'probability', value: string) => {
  draft.value[key] = value.trim() === '' ? Number.NaN : Number(value)
}
const setCode = (value: string) => {
  draft.value.reply.code = value.trim() === '' ? Number.NaN : Number(value)
}
const shown = (n: number) => (Number.isNaN(n) ? '' : String(n))

const setField = (index: number, field: SmtpConditionField) => {
  const c = draft.value.conditions[index]
  c.field = field
  if (field !== 'header') delete c.name
}

const err = (key: string) => errors.value[key]
const describedBy = (key: string) => (err(key) ? `${id}-err-${key.replace('.', '-')}` : undefined)

const submit = async () => {
  if (props.readOnly) return
  if (await editor.submit()) {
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
    class="smtp-editor"
    novalidate
    data-test="smtp-rule-editor"
    @submit.prevent="submit"
  >
    <div class="smtp-editor__head">
      <button
        type="button"
        class="smtp-btn smtp-btn--ghost"
        @click="emit('close')"
      >
        ← {{ backLabel }}
      </button>
      <span class="smtp-editor__spacer" />
      <h2
        class="smtp-editor__title"
        tabindex="-1"
      >
        {{ title }}
      </h2>
    </div>

    <div class="smtp-editor__scroll">
      <div
        v-if="readOnly"
        class="smtp-callout smtp-callout--yaml"
      >
        <span><b>From buggregator.yaml.</b> Change it in the file and restart the server, or make an
          editable copy: it runs after the yaml rules.</span>
        <button
          type="button"
          class="smtp-btn"
          @click="emit('duplicate')"
        >
          Duplicate as new rule
        </button>
      </div>
      <div
        v-if="madeFrom"
        class="smtp-callout smtp-callout--note"
        data-test="smtp-made-from"
      >
        <span><b>Made from a mail:</b> “{{ madeFrom }}”. Sender and recipient are filled in. Pick the
          stage and the reply.</span>
      </div>
      <div
        v-if="formError"
        class="smtp-callout"
        role="alert"
      >
        <span><b>Couldn't save.</b> {{ formError }}</span>
      </div>

      <fieldset
        class="smtp-editor__body"
        :disabled="readOnly"
      >
        <div class="smtp-editor__row">
          <div class="smtp-field smtp-field--grow">
            <label
              class="smtp-field__label"
              :for="`${id}-name`"
            >Name <span class="smtp-field__opt">optional</span></label>
            <input
              :id="`${id}-name`"
              v-model="draft.name"
              class="smtp-input"
              autocomplete="off"
            >
          </div>
          <div class="smtp-field">
            <span
              :id="`${id}-enabled`"
              class="smtp-field__label"
            >Enabled</span>
            <button
              type="button"
              role="switch"
              class="smtp-switch"
              :aria-checked="draft.enabled"
              :aria-labelledby="`${id}-enabled`"
              @click="draft.enabled = !draft.enabled"
            >
              <span class="smtp-switch__track"><span class="smtp-switch__knob" /></span>
              {{ draft.enabled ? 'On' : 'Off' }}
            </button>
          </div>
        </div>

        <h3 class="smtp-editor__section">
          When
        </h3>
        <SmtpStageStepper
          v-model="draft.stage"
          :disabled="readOnly"
        />

        <div class="smtp-field">
          <label
            class="smtp-field__label"
            :for="`${id}-project`"
          >Project</label>
          <select
            :id="`${id}-project`"
            v-model="draft.project"
            class="smtp-input smtp-input--select"
          >
            <option value="">
              All projects
            </option>
            <option
              v-for="p in projectOptions"
              :key="p"
              :value="p"
            >
              {{ p }}
            </option>
          </select>
        </div>

        <div
          class="smtp-conds"
          role="group"
          :aria-labelledby="`${id}-conds`"
        >
          <p
            :id="`${id}-conds`"
            class="smtp-field__label"
          >
            Conditions <span class="smtp-field__opt">all must match · none = every mail</span>
          </p>
          <div
            v-for="(c, i) in draft.conditions"
            :key="i"
            class="smtp-conds__item"
            data-test="smtp-condition"
          >
            <div class="smtp-conds__row">
              <select
                class="smtp-input smtp-input--select"
                :class="{ 'smtp-input--error': err(`conditions.${i}`) }"
                :value="c.field"
                :aria-label="`Condition ${i + 1}: field`"
                :aria-invalid="err(`conditions.${i}`) ? 'true' : undefined"
                :aria-describedby="describedBy(`conditions.${i}`)"
                @change="setField(i, ($event.target as HTMLSelectElement).value as SmtpConditionField)"
              >
                <option
                  v-for="f in fieldsFor"
                  :key="f.id"
                  :value="f.id"
                >
                  {{ f.label }}
                </option>
              </select>
              <input
                v-if="c.field === 'header'"
                v-model="c.name"
                class="smtp-input smtp-input--mono"
                placeholder="X-Mailer"
                :aria-label="`Condition ${i + 1}: header name`"
              >
              <select
                v-model="c.op"
                class="smtp-input smtp-input--select"
                :aria-label="`Condition ${i + 1}: check`"
              >
                <option
                  v-for="op in CONDITION_OPS"
                  :key="op.id"
                  :value="op.id"
                >
                  {{ op.label }}
                </option>
              </select>
              <input
                v-if="opTakesValue(c.op)"
                v-model="c.value"
                class="smtp-input smtp-input--mono smtp-conds__value"
                :placeholder="c.field === 'subject' || c.field === 'header' ? 'Invoice' : '*@example.com'"
                :aria-label="`Condition ${i + 1}: value`"
              >
              <button
                v-if="!readOnly"
                type="button"
                class="smtp-icon"
                :aria-label="`Remove condition ${i + 1}`"
                @click="editor.removeCondition(i)"
              >
                ✕
              </button>
            </div>
            <p
              v-if="err(`conditions.${i}`)"
              :id="describedBy(`conditions.${i}`)"
              class="smtp-field__error"
              role="alert"
            >
              ⚠ {{ err(`conditions.${i}`) }}
              <button
                v-if="!readOnly && /known only at DATA|known from/.test(err(`conditions.${i}`) || '')"
                type="button"
                class="smtp-btn"
                data-test="smtp-fix-stage"
                @click="editor.fixStage()"
              >
                {{ fixLabel }}
              </button>
            </p>
          </div>
          <button
            v-if="!readOnly"
            type="button"
            class="smtp-link"
            @click="editor.addCondition()"
          >
            + Add condition
          </button>
          <p class="smtp-field__hint">
            <code>*</code> = any text. Case does not matter.
          </p>
        </div>

        <h3 class="smtp-editor__section">
          Then
        </h3>
        <div class="smtp-field">
          <span
            :id="`${id}-answer`"
            class="smtp-field__label"
          >Answer</span>
          <SegmentedControl
            v-model="action"
            :options="ANSWERS"
            variant="outline"
            :aria-labelledby="`${id}-answer`"
            test-prefix="smtp-action-"
          />
        </div>

        <template v-if="draft.action === 'reply'">
          <div class="smtp-editor__row">
            <div class="smtp-field">
              <label
                class="smtp-field__label"
                :for="`${id}-code`"
              >Code</label>
              <input
                :id="`${id}-code`"
                class="smtp-input smtp-input--mono smtp-input--short"
                :class="{ 'smtp-input--error': err('reply.code') }"
                inputmode="numeric"
                :value="shown(draft.reply.code)"
                :aria-invalid="err('reply.code') ? 'true' : undefined"
                :aria-describedby="describedBy('reply.code')"
                @input="setCode(($event.target as HTMLInputElement).value)"
              >
            </div>
            <div class="smtp-field">
              <label
                class="smtp-field__label"
                :for="`${id}-enh`"
              >Enhanced code <span class="smtp-field__opt">optional</span></label>
              <input
                :id="`${id}-enh`"
                v-model="draft.reply.enhanced"
                class="smtp-input smtp-input--mono smtp-input--short"
                :class="{ 'smtp-input--error': err('reply.enhanced') }"
                placeholder="4.2.2"
                :aria-invalid="err('reply.enhanced') ? 'true' : undefined"
                :aria-describedby="describedBy('reply.enhanced')"
              >
            </div>
            <div class="smtp-field smtp-field--grow">
              <label
                class="smtp-field__label"
                :for="`${id}-msg`"
              >Message</label>
              <input
                :id="`${id}-msg`"
                v-model="draft.reply.message"
                class="smtp-input"
                :class="{ 'smtp-input--error': err('reply.message') }"
                :aria-invalid="err('reply.message') ? 'true' : undefined"
                :aria-describedby="describedBy('reply.message')"
              >
            </div>
          </div>
          <p
            v-for="key in ['reply.code', 'reply.enhanced', 'reply.message']"
            v-show="err(key)"
            :id="describedBy(key)"
            :key="key"
            class="smtp-field__error"
          >
            ⚠ {{ err(key) }}
          </p>
          <div
            class="smtp-codes"
            role="group"
            aria-label="Quick codes"
          >
            <span class="smtp-codes__label">4xx · retry later</span>
            <button
              v-for="q in tempCodes"
              :key="q.code"
              type="button"
              class="smtp-chip"
              :aria-pressed="draft.reply.code === q.code"
              :title="`${q.enhanced} ${q.message}`"
              @click="editor.pickCode(q.code)"
            >
              {{ q.code }}
            </button>
            <span class="smtp-codes__label">5xx · permanent</span>
            <button
              v-for="q in permCodes"
              :key="q.code"
              type="button"
              class="smtp-chip"
              :aria-pressed="draft.reply.code === q.code"
              :title="`${q.enhanced} ${q.message}`"
              @click="editor.pickCode(q.code)"
            >
              {{ q.code }}
            </button>
          </div>
          <p class="smtp-field__hint">
            {{ codeMeaning(draft.reply.code) }}
          </p>
        </template>

        <div class="smtp-editor__row">
          <div class="smtp-field">
            <label
              class="smtp-field__label"
              :for="`${id}-delay`"
            >Delay</label>
            <span class="smtp-addon">
              <input
                :id="`${id}-delay`"
                class="smtp-input smtp-input--mono smtp-input--short"
                :class="{ 'smtp-input--error': err('delay_ms') }"
                inputmode="numeric"
                :value="shown(draft.delay_ms)"
                :aria-invalid="err('delay_ms') ? 'true' : undefined"
                :aria-describedby="describedBy('delay_ms')"
                @input="setNumber('delay_ms', ($event.target as HTMLInputElement).value)"
              >
              <span class="smtp-addon__text">ms</span>
            </span>
          </div>
          <div class="smtp-field">
            <label
              class="smtp-field__label"
              :for="`${id}-chance`"
            >Chance</label>
            <span class="smtp-addon">
              <input
                :id="`${id}-chance`"
                class="smtp-input smtp-input--mono smtp-input--short"
                :class="{ 'smtp-input--error': err('probability') }"
                inputmode="numeric"
                :value="shown(draft.probability)"
                :aria-invalid="err('probability') ? 'true' : undefined"
                :aria-describedby="describedBy('probability')"
                @input="setNumber('probability', ($event.target as HTMLInputElement).value)"
              >
              <span class="smtp-addon__text">%</span>
            </span>
          </div>
        </div>
        <p
          v-for="key in ['delay_ms', 'probability']"
          v-show="err(key)"
          :id="describedBy(key)"
          :key="key"
          class="smtp-field__error"
        >
          ⚠ {{ err(key) }}
        </p>

        <div class="smtp-field">
          <span class="smtp-field__label">Client will see</span>
          <SmtpTalk
            :lines="talk"
            label="What the client app will see"
          />
        </div>
      </fieldset>

      <SmtpRuleCheck
        :rule="draft"
        :events="events"
      />
    </div>

    <div class="smtp-editor__foot">
      <button
        v-if="existing && !readOnly"
        type="button"
        class="smtp-btn smtp-btn--danger"
        @click="emit('remove')"
      >
        Delete
      </button>
      <span class="smtp-editor__spacer" />
      <template v-if="readOnly">
        <button
          type="button"
          class="smtp-btn smtp-btn--primary"
          @click="emit('close')"
        >
          Close
        </button>
      </template>
      <template v-else>
        <button
          type="button"
          class="smtp-btn"
          @click="emit('close')"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="smtp-btn smtp-btn--primary"
          :disabled="!canSave"
          :aria-busy="saving"
          data-test="smtp-rule-save"
        >
          {{ saving ? 'Saving…' : existing ? 'Save rule' : 'Create rule' }}
        </button>
      </template>
    </div>
  </form>
</template>

<style lang="scss" scoped>
@use '../smtp-rules-kit' as *;

.smtp-editor {
  @apply flex flex-col flex-1 min-h-0;
}

.smtp-editor__head {
  @apply flex items-center gap-2 px-3 md:px-4 min-h-[44px] py-1.5 border-b border-gray-200 dark:border-gray-700;
}

.smtp-editor__title {
  @apply text-xs font-semibold text-gray-900 dark:text-white;

  // focused by script when the editor opens; not a control
  &:focus {
    outline: none;
  }
}

.smtp-editor__spacer {
  @apply flex-1;
}

.smtp-editor__scroll {
  @apply flex flex-col gap-4 flex-1 min-h-0 overflow-auto p-4 md:p-5;
}

.smtp-editor__body {
  @apply flex flex-col gap-4 min-w-0;
}

.smtp-editor__row {
  @apply flex flex-wrap items-end gap-3;
}

.smtp-editor__section {
  @apply text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300;
}

.smtp-editor__foot {
  @apply flex flex-wrap items-center gap-2 px-4 py-2 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800;

  @media (max-width: 639px) {
    .smtp-btn {
      @apply flex-1;
    }

    .smtp-editor__spacer {
      @apply hidden;
    }
  }
}

.smtp-conds {
  @apply flex flex-col gap-2 min-w-0;
}

.smtp-conds__item {
  @apply flex flex-col gap-1;
}

.smtp-conds__row {
  @apply grid gap-2 items-center;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;

  @media (min-width: 640px) {
    @apply flex;
  }
}

.smtp-conds__value {
  @apply col-span-2;

  @media (min-width: 640px) {
    @apply flex-1;
  }
}

.smtp-codes {
  @apply flex flex-wrap items-center gap-1.5;
}

.smtp-codes__label {
  @apply text-2xs text-gray-500 dark:text-gray-400;
}

.smtp-switch {
  @apply inline-flex items-center gap-2 h-9 text-sm text-gray-800 dark:text-gray-100;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 rounded;

  @media (max-width: 639px) {
    @apply h-11;
  }
}

.smtp-switch__track {
  @apply relative w-[30px] h-[18px] rounded-full border border-gray-500 bg-gray-200 dark:bg-gray-700;

  [aria-checked='true'] & {
    @apply bg-blue-600 border-blue-600;
  }
}

.smtp-switch__knob {
  @apply absolute top-px left-px w-3.5 h-3.5 rounded-full bg-white shadow transition-transform;

  [aria-checked='true'] & {
    @apply translate-x-3;
  }
}
</style>
