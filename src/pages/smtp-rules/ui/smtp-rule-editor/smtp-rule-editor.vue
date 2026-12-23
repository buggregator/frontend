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
import { SegmentedControl, IconSvg } from '@/shared/ui'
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
    class="rule-editor"
    novalidate
    data-test="smtp-rule-editor"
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
        /> {{ backLabel }}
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
        v-if="madeFrom"
        class="rule-callout rule-callout--note"
        data-test="smtp-made-from"
      >
        <span><b>Made from a mail:</b> “{{ madeFrom }}”. Sender and recipient are filled in. Pick the
          stage and the reply.</span>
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
              :for="`${id}-name`"
            >Name <span class="rule-field__opt">optional</span></label>
            <input
              :id="`${id}-name`"
              v-model="draft.name"
              class="rule-input"
              autocomplete="off"
            >
          </div>
          <div class="rule-field">
            <span
              :id="`${id}-enabled`"
              class="rule-field__label"
            >Enabled</span>
            <button
              type="button"
              role="switch"
              class="rule-switch"
              :aria-checked="draft.enabled"
              :aria-labelledby="`${id}-enabled`"
              @click="draft.enabled = !draft.enabled"
            >
              <span class="rule-switch__track"><span class="rule-switch__knob" /></span>
              {{ draft.enabled ? 'On' : 'Off' }}
            </button>
          </div>
        </div>

        <h3 class="rule-editor__section">
          When
        </h3>
        <SmtpStageStepper
          v-model="draft.stage"
          :disabled="readOnly"
        />

        <div class="rule-field">
          <label
            class="rule-field__label"
            :for="`${id}-project`"
          >Project</label>
          <select
            :id="`${id}-project`"
            v-model="draft.project"
            class="rule-input rule-input--select"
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
            class="rule-field__label"
          >
            Conditions <span class="rule-field__opt">all must match · none = every mail</span>
          </p>
          <div
            v-for="(c, i) in draft.conditions"
            :key="i"
            class="smtp-conds__item"
            data-test="smtp-condition"
          >
            <div class="smtp-conds__row">
              <select
                class="rule-input rule-input--select"
                :class="{ 'rule-input--error': err(`conditions.${i}`) }"
                :value="c.field"
                :aria-label="`Condition ${i + 1}: field`"
                :aria-invalid="err(`conditions.${i}`) ? 'true' : undefined"
                :aria-describedby="describedBy(`conditions.${i}`)"
                @change="
                  setField(i, ($event.target as HTMLSelectElement).value as SmtpConditionField)
                "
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
                class="rule-input rule-input--mono"
                placeholder="X-Mailer"
                :aria-label="`Condition ${i + 1}: header name`"
              >
              <select
                v-model="c.op"
                class="rule-input rule-input--select"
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
                class="rule-input rule-input--mono smtp-conds__value"
                :placeholder="
                  c.field === 'subject' || c.field === 'header' ? 'Invoice' : '*@example.com'
                "
                :aria-label="`Condition ${i + 1}: value`"
              >
              <button
                v-if="!readOnly"
                type="button"
                class="rule-icon"
                :aria-label="`Remove condition ${i + 1}`"
                @click="editor.removeCondition(i)"
              >
                <IconSvg
                  name="times"
                  size="sm"
                />
              </button>
            </div>
            <p
              v-if="err(`conditions.${i}`)"
              :id="describedBy(`conditions.${i}`)"
              class="rule-field__error"
              role="alert"
            >
              <span><IconSvg
                name="alert"
                size="sm"
              /> {{ err(`conditions.${i}`) }}</span>
              <button
                v-if="
                  !readOnly && /known only at DATA|known from/.test(err(`conditions.${i}`) || '')
                "
                type="button"
                class="rule-btn"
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
            class="rule-link"
            @click="editor.addCondition()"
          >
            <IconSvg
              name="plus"
              size="sm"
            /> Add condition
          </button>
          <p class="rule-field__hint">
            <code>*</code> = any text. Case does not matter.
          </p>
        </div>

        <h3 class="rule-editor__section">
          Then
        </h3>
        <div class="rule-field">
          <span
            :id="`${id}-answer`"
            class="rule-field__label"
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
          <div class="rule-editor__row">
            <div class="rule-field">
              <label
                class="rule-field__label"
                :for="`${id}-code`"
              >Code</label>
              <input
                :id="`${id}-code`"
                class="rule-input rule-input--mono rule-input--short"
                :class="{ 'rule-input--error': err('reply.code') }"
                inputmode="numeric"
                :value="shown(draft.reply.code)"
                :aria-invalid="err('reply.code') ? 'true' : undefined"
                :aria-describedby="describedBy('reply.code')"
                @input="setCode(($event.target as HTMLInputElement).value)"
              >
            </div>
            <div class="rule-field">
              <label
                class="rule-field__label"
                :for="`${id}-enh`"
              >Enhanced code <span class="rule-field__opt">optional</span></label>
              <input
                :id="`${id}-enh`"
                v-model="draft.reply.enhanced"
                class="rule-input rule-input--mono rule-input--short"
                :class="{ 'rule-input--error': err('reply.enhanced') }"
                placeholder="4.2.2"
                :aria-invalid="err('reply.enhanced') ? 'true' : undefined"
                :aria-describedby="describedBy('reply.enhanced')"
              >
            </div>
            <div class="rule-field rule-field--grow">
              <label
                class="rule-field__label"
                :for="`${id}-msg`"
              >Message</label>
              <input
                :id="`${id}-msg`"
                v-model="draft.reply.message"
                class="rule-input"
                :class="{ 'rule-input--error': err('reply.message') }"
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
            class="rule-field__error"
          >
            <span><IconSvg
              name="alert"
              size="sm"
            /> {{ err(key) }}</span>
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
              class="rule-chip"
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
              class="rule-chip"
              :aria-pressed="draft.reply.code === q.code"
              :title="`${q.enhanced} ${q.message}`"
              @click="editor.pickCode(q.code)"
            >
              {{ q.code }}
            </button>
          </div>
          <p class="rule-field__hint">
            {{ codeMeaning(draft.reply.code) }}
          </p>
        </template>

        <div class="rule-editor__row">
          <div class="rule-field">
            <label
              class="rule-field__label"
              :for="`${id}-delay`"
            >Delay</label>
            <span class="rule-addon">
              <input
                :id="`${id}-delay`"
                class="rule-input rule-input--mono rule-input--short"
                :class="{ 'rule-input--error': err('delay_ms') }"
                inputmode="numeric"
                :value="shown(draft.delay_ms)"
                :aria-invalid="err('delay_ms') ? 'true' : undefined"
                :aria-describedby="describedBy('delay_ms')"
                @input="setNumber('delay_ms', ($event.target as HTMLInputElement).value)"
              >
              <span class="rule-addon__text">ms</span>
            </span>
          </div>
          <div class="rule-field">
            <label
              class="rule-field__label"
              :for="`${id}-chance`"
            >Chance</label>
            <span class="rule-addon">
              <input
                :id="`${id}-chance`"
                class="rule-input rule-input--mono rule-input--short"
                :class="{ 'rule-input--error': err('probability') }"
                inputmode="numeric"
                :value="shown(draft.probability)"
                :aria-invalid="err('probability') ? 'true' : undefined"
                :aria-describedby="describedBy('probability')"
                @input="setNumber('probability', ($event.target as HTMLInputElement).value)"
              >
              <span class="rule-addon__text">%</span>
            </span>
          </div>
        </div>
        <p
          v-for="key in ['delay_ms', 'probability']"
          v-show="err(key)"
          :id="describedBy(key)"
          :key="key"
          class="rule-field__error"
        >
          <span><IconSvg
            name="alert"
            size="sm"
          /> {{ err(key) }}</span>
        </p>

        <div class="rule-field">
          <span class="rule-field__label">Client will see</span>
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

    <div class="rule-editor__foot">
      <button
        v-if="existing && !readOnly"
        type="button"
        class="rule-btn rule-btn--danger"
        @click="emit('remove')"
      >
        Delete
      </button>
      <span class="rule-editor__spacer" />
      <template v-if="readOnly">
        <button
          type="button"
          class="rule-btn rule-btn--primary"
          @click="emit('close')"
        >
          Close
        </button>
      </template>
      <template v-else>
        <button
          type="button"
          class="rule-btn"
          @click="emit('close')"
        >
          Cancel
        </button>
        <button
          type="submit"
          class="rule-btn rule-btn--primary"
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
@use 'src/shared/ui/rule-kit/rule-kit' as *;
@use 'src/shared/ui/rule-kit/rule-editor' as *;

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
</style>
