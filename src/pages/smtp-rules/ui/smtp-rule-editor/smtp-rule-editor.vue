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
  type SmtpConditionOp,
  type SmtpRuleAction,
  type SmtpRuleInput
} from '@/entities/smtp'
import type { ServerEvent } from '@/shared/types'
import {
  IconSvg,
  NumberField,
  SegmentedControl,
  SelectField,
  SwitchField,
  TextField
} from '@/shared/ui'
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
  return [{ value: '', label: 'All projects' }, ...list.map((value) => ({ value }))]
})

const FIELDS = CONDITION_FIELDS.map((f) => ({ value: f.id, label: f.label }))
const CHECKS = CONDITION_OPS.map((o) => ({ value: o.id, label: o.label }))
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
          <div class="rule-field--grow">
            <TextField
              v-model="draft.name"
              label="Name"
              label-note="optional"
              autocomplete="off"
            />
          </div>
          <SwitchField
            v-model="draft.enabled"
            class="rule-editor__switch"
            label="Enabled"
          />
        </div>

        <h3 class="rule-editor__section">
          When
        </h3>
        <SmtpStageStepper
          v-model="draft.stage"
          :disabled="readOnly"
        />

        <div class="smtp-editor__project">
          <SelectField
            v-model="draft.project"
            label="Project"
            size="md"
            :options="projectOptions"
            :disabled="readOnly"
          />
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
              <div class="smtp-conds__pick">
                <SelectField
                  hide-label
                  size="md"
                  :label="`Condition ${i + 1}: field`"
                  :options="FIELDS"
                  :model-value="c.field"
                  :invalid="!!err(`conditions.${i}`)"
                  :described-by="describedBy(`conditions.${i}`)"
                  :disabled="readOnly"
                  @update:model-value="setField(i, $event as SmtpConditionField)"
                />
              </div>
              <TextField
                v-if="c.field === 'header'"
                v-model="c.name"
                hide-label
                mono
                :label="`Condition ${i + 1}: header name`"
                placeholder="X-Mailer"
              />
              <div class="smtp-conds__pick">
                <SelectField
                  hide-label
                  size="md"
                  :label="`Condition ${i + 1}: check`"
                  :options="CHECKS"
                  :model-value="c.op"
                  :disabled="readOnly"
                  @update:model-value="c.op = $event as SmtpConditionOp"
                />
              </div>
              <div
                v-if="opTakesValue(c.op)"
                class="smtp-conds__value"
              >
                <TextField
                  v-model="c.value"
                  hide-label
                  mono
                  :label="`Condition ${i + 1}: value`"
                  :placeholder="
                    c.field === 'subject' || c.field === 'header' ? 'Invoice' : '*@example.com'
                  "
                />
              </div>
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
            <NumberField
              label="Code"
              short
              :model-value="draft.reply.code"
              :error="err('reply.code')"
              @update:model-value="draft.reply.code = $event ?? Number.NaN"
            />
            <TextField
              v-model="draft.reply.enhanced"
              label="Enhanced code"
              label-note="optional"
              mono
              short
              :error="err('reply.enhanced')"
              placeholder="4.2.2"
            />
            <div class="rule-field--grow">
              <TextField
                v-model="draft.reply.message"
                label="Message"
                :error="err('reply.message')"
              />
            </div>
          </div>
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
          <NumberField
            label="Delay"
            short
            suffix="ms"
            :model-value="draft.delay_ms"
            :error="err('delay_ms')"
            @update:model-value="draft.delay_ms = $event ?? Number.NaN"
          />
          <NumberField
            label="Chance"
            short
            suffix="%"
            :model-value="draft.probability"
            :error="err('probability')"
            @update:model-value="draft.probability = $event ?? Number.NaN"
          />
        </div>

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

.smtp-editor__project {
  @apply sm:max-w-xs;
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

.smtp-conds__pick {
  @apply sm:w-40;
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
