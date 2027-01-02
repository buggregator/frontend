<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, useId } from 'vue'
import {
  CONDITION_FIELDS,
  CONDITION_OPS,
  clientSees,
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
import type { FeedAnswer } from '@/shared/stores'
import type { ServerEvent } from '@/shared/types'
import {
  AppButton,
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
  eventsAnswer?: FeedAnswer
  save: (input: SmtpRuleInput) => Promise<unknown>
}

const props = withDefaults(defineProps<Props>(), {
  backLabel: 'Replies',
  madeFrom: '',
  projects: () => [],
  eventsAnswer: 'ready'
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
  { value: 'reply' as const, label: 'Refuse' },
  { value: 'disconnect' as const, label: 'Hang up' },
  { value: 'accept' as const, label: 'Accept later' }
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
      <AppButton
        variant="quiet"
        size="form"
        icon="arrow-left"
        @click="emit('close')"
      >
        {{ backLabel }}
      </AppButton>
      <h2
        class="rule-editor__title"
        tabindex="-1"
      >
        {{ title }}
      </h2>
      <span class="rule-editor__spacer" />
      <SwitchField
        v-model="draft.enabled"
        label="Enabled"
        :disabled="readOnly"
      />
    </div>

    <div class="rule-editor__scroll">
      <div
        v-if="readOnly"
        class="rule-callout rule-callout--yaml"
      >
        <span><b>From buggregator.yaml.</b> Change it in the file and restart the server, or make an
          editable copy: it runs after the yaml rules.</span>
        <AppButton
          size="form"
          @click="emit('duplicate')"
        >
          Duplicate as new rule
        </AppButton>
      </div>
      <div
        v-if="madeFrom"
        class="rule-callout rule-callout--note"
        data-test="smtp-made-from"
      >
        <span><b>Made from a mail:</b> “{{ madeFrom }}”. Sender and recipient are filled in. Pick the
          step and the answer.</span>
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
        <h3 class="rule-editor__section">
          When
        </h3>
        <SmtpStageStepper
          v-model="draft.stage"
          :disabled="readOnly"
        />

        <div class="rule-editor__row">
          <div class="rule-field--grow">
            <TextField
              v-model="draft.name"
              label="Name"
              label-note="optional"
              placeholder="Mailbox full"
              autocomplete="off"
            />
          </div>
          <div class="rule-field--grow">
            <SelectField
              v-model="draft.project"
              label="Project"
              size="md"
              :options="projectOptions"
              :error="err('project')"
              :disabled="readOnly"
            />
          </div>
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
            Conditions
            <span class="rule-field__opt">{{
              draft.conditions.length ? 'all must match' : 'none means every mail'
            }}</span>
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
              <AppButton
                v-if="!readOnly"
                size="form"
                icon="times"
                icon-only
                :label="`Remove condition ${i + 1}`"
                @click="editor.removeCondition(i)"
              />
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
              <AppButton
                v-if="
                  !readOnly && /known only at DATA|known from/.test(err(`conditions.${i}`) || '')
                "
                size="form"
                data-test="smtp-fix-stage"
                @click="editor.fixStage()"
              >
                {{ fixLabel }}
              </AppButton>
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
            <code>*</code> stands for any text. Upper and lower case are the same.
          </p>
        </div>

        <h3 class="rule-editor__section">
          Then
        </h3>
        <div class="rule-field">
          <span
            :id="`${id}-answer`"
            class="sr-only"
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
              label="Second code"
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
            <span class="smtp-codes__label">Try again:</span>
            <AppButton
              v-for="q in tempCodes"
              :key="q.code"
              class="font-mono"
              :pressed="draft.reply.code === q.code"
              :title="`${q.enhanced} ${q.message}`"
              @click="editor.pickCode(q.code)"
            >
              {{ q.code }}
            </AppButton>
            <span class="smtp-codes__label">Never:</span>
            <AppButton
              v-for="q in permCodes"
              :key="q.code"
              class="font-mono"
              :pressed="draft.reply.code === q.code"
              :title="`${q.enhanced} ${q.message}`"
              @click="editor.pickCode(q.code)"
            >
              {{ q.code }}
            </AppButton>
          </div>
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
            label="How often"
            short
            suffix="%"
            :model-value="draft.probability"
            :error="err('probability')"
            @update:model-value="draft.probability = $event ?? Number.NaN"
          />
        </div>

        <div class="rule-field">
          <h3 class="rule-editor__section">
            What your app will see
          </h3>
          <SmtpTalk
            :lines="talk"
            label="What your app will see"
          />
        </div>
      </fieldset>

      <SmtpRuleCheck
        :rule="draft"
        :events="events"
        :answer="eventsAnswer"
      />
    </div>

    <div class="rule-editor__foot">
      <AppButton
        v-if="existing && !readOnly"
        variant="danger"
        size="form"
        @click="emit('remove')"
      >
        Delete
      </AppButton>
      <span class="rule-editor__spacer" />
      <template v-if="readOnly">
        <AppButton
          variant="primary"
          size="form"
          @click="emit('close')"
        >
          Close
        </AppButton>
      </template>
      <template v-else>
        <AppButton
          size="form"
          @click="emit('close')"
        >
          Cancel
        </AppButton>
        <AppButton
          variant="primary"
          size="form"
          type="submit"
          :disabled="!canSave && !saving"
          :busy="saving"
          data-test="smtp-rule-save"
        >
          {{ saving ? 'Saving…' : existing ? 'Save rule' : 'Create rule' }}
        </AppButton>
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
