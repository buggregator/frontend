<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { NumberField, SelectField, SwitchField, TextArea, TextField } from '@/shared/ui'
import { HeaderRows } from '@/shared/ui/header-rows'
import { formatJson } from '../../lib/mock-format'
import { bodyBytes, MAX_BODY_BYTES } from '../../lib/mock-rule'
import { insertAt } from '../../lib/mock-template'
import { MOCK_METHODS, type MockRuleErrors, type MockRuleInput } from '../../types'
import MockConditions from '../mock-conditions/mock-conditions.vue'
import MockTemplateHelpers from '../mock-template-helpers/mock-template-helpers.vue'
import MockTemplatePreview from '../mock-template-preview/mock-template-preview.vue'

type Props = {
  modelValue: MockRuleInput
  errors?: MockRuleErrors
  readOnly?: boolean
  projects?: string[]
  baseUrl: string
}

const props = withDefaults(defineProps<Props>(), {
  errors: () => ({}),
  readOnly: false,
  projects: () => []
})

const emit = defineEmits<{ 'update:modelValue': [value: MockRuleInput] }>()

const STATUS_CHIPS = [200, 201, 204, 400, 401, 404, 422, 500, 502]

const patch = (part: Partial<MockRuleInput>) =>
  emit('update:modelValue', { ...props.modelValue, ...part })

// Header rows are edited as a list (a name may be typed in several steps);
// the rule keeps them as an object. The parent remounts the form (`key`) for
// another rule, so the rows start from the rule once.
const rows = ref<{ name: string; value: string }[]>(
  Object.entries(props.modelValue.headers).map(([name, value]) => ({ name, value }))
)

watch(
  rows,
  (list) => {
    const headers: Record<string, string> = {}
    list.forEach(({ name, value }) => {
      if (name || value) headers[name] = value
    })
    patch({ headers })
  },
  { deep: true }
)

// A seed left half-typed is dropped with the template: the field hides.
const setTemplate = (template: boolean) => {
  const seed = template || Number.isInteger(props.modelValue.seed) ? props.modelValue.seed : 0
  patch({ template, seed })
}

const bytes = computed(() => bodyBytes(props.modelValue.body))
const bytesText = computed(() =>
  bytes.value >= 1024 ? `${(bytes.value / 1024).toFixed(1)} KB` : `${bytes.value} B`
)
const formattedBody = computed(() => formatJson(props.modelValue.body))
const canFormat = computed(
  () => !!formattedBody.value && formattedBody.value !== props.modelValue.body
)

const methodOptions = MOCK_METHODS.map((value) => ({ value }))
const projectOptions = computed(() => {
  const { project } = props.modelValue
  const list = project && !props.projects.includes(project) ? [...props.projects, project] : props.projects
  return [{ value: '', label: 'All projects' }, ...list.map((value) => ({ value }))]
})

const sampleUrl = computed(() => {
  const sample = (props.modelValue.path || '/')
    .replace(/\{[^}]+\}/g, '42')
    .replace(/\*$/, 'a/b.png')
  const method = props.modelValue.method === 'ANY' ? 'GET' : props.modelValue.method
  return `curl -X ${method} ${props.baseUrl}${sample.replace(/^\//, '')}`
})

// A helper goes into the body where the cursor is (or over the selection).
const bodyField = ref<InstanceType<typeof TextArea> | null>(null)
const insertIntoBody = (snippet: string) =>
  bodyField.value?.insert((text, start, end) => insertAt(text, start, end, snippet))

const bodyKind = computed(() => {
  if (props.modelValue.template) return 'Template'
  return formattedBody.value ? 'JSON' : props.modelValue.body ? 'Plain text' : 'Empty'
})
</script>

<template>
  <div class="mock-rule-form">
    <div class="mock-rule-form__meta">
      <div class="mock-rule-form__grow">
        <TextField
          id="mock-f-name"
          label="Name"
          label-note="optional"
          :model-value="modelValue.name"
          :placeholder="`${modelValue.method} ${modelValue.path}`"
          :readonly="readOnly"
          @update:model-value="patch({ name: $event })"
        />
      </div>
      <div class="mock-rule-form__switch">
        <SwitchField
          label="Enabled"
          :model-value="modelValue.enabled"
          :disabled="readOnly"
          @update:model-value="patch({ enabled: $event })"
        />
      </div>
    </div>

    <fieldset class="mock-rule-form__section">
      <legend class="mock-rule-form__legend">
        When a request matches
      </legend>
      <div class="mock-rule-form__match">
        <div class="mock-rule-form__method">
          <SelectField
            id="mock-f-method"
            label="Method"
            size="md"
            mono
            :options="methodOptions"
            :model-value="modelValue.method"
            :disabled="readOnly"
            @update:model-value="patch({ method: $event as MockRuleInput['method'] })"
          />
        </div>
        <div class="mock-rule-form__grow">
          <TextField
            id="mock-f-path"
            label="Path"
            mono
            prefix="/mock"
            placeholder="/users/{id}"
            :model-value="modelValue.path"
            :error="errors.path"
            :readonly="readOnly"
            spellcheck="false"
            autocomplete="off"
            @update:model-value="patch({ path: $event })"
          >
            <template #hint>
              <code>{id}</code> one segment · <code>*</code> at the end: the rest of the path · the
              query string is ignored
            </template>
          </TextField>
        </div>
      </div>
      <SelectField
        id="mock-f-project"
        label="Project"
        size="md"
        :options="projectOptions"
        :model-value="modelValue.project"
        :disabled="readOnly"
        @update:model-value="patch({ project: $event })"
      >
        <template #hint>
          Taken from the <code>X-Buggregator-Project</code> header or
          <code>http://mock:project@host</code>
        </template>
      </SelectField>
      <MockConditions
        :model-value="modelValue.conditions"
        :errors="errors"
        :read-only="readOnly"
        @update:model-value="patch({ conditions: $event })"
      />
    </fieldset>

    <fieldset class="mock-rule-form__section">
      <legend class="mock-rule-form__legend">
        Respond with
      </legend>
      <!-- An emptied number is NaN in the rule: its error comes from there. -->
      <div class="mock-rule-form__match">
        <NumberField
          id="mock-f-status"
          label="Status"
          short
          :model-value="modelValue.status"
          :error="errors.status"
          :readonly="readOnly"
          @update:model-value="patch({ status: $event ?? Number.NaN })"
        />
        <NumberField
          id="mock-f-delay"
          label="Delay"
          short
          suffix="ms"
          :model-value="modelValue.delay_ms"
          :error="errors.delay_ms"
          :readonly="readOnly"
          @update:model-value="patch({ delay_ms: $event ?? Number.NaN })"
        />
      </div>
      <div
        v-if="!readOnly"
        class="mock-rule-form__chips"
        role="group"
        aria-label="Common status codes"
      >
        <button
          v-for="s in STATUS_CHIPS"
          :key="s"
          type="button"
          class="mock-rule-form__chip"
          :aria-pressed="modelValue.status === s"
          @click="patch({ status: s })"
        >
          {{ s }}
        </button>
      </div>

      <div class="mock-rule-form__group">
        <HeaderRows
          v-model="rows"
          exact
          :error="errors.headers"
          :read-only="readOnly"
        />
        <p class="mock-rule-form__hint">
          Always added: <code>Content-Security-Policy: sandbox</code>,
          <code>X-Content-Type-Options: nosniff</code>
        </p>
      </div>

      <div class="mock-rule-form__group">
        <SwitchField
          class="mock-rule-form__template"
          label="Template"
          described-by="mock-hint-template"
          :model-value="modelValue.template"
          :disabled="readOnly"
          @update:model-value="setTemplate"
        />
        <p
          id="mock-hint-template"
          class="mock-rule-form__hint"
        >
          <template v-if="modelValue.template">
            Body and header values are Go templates, rendered for every request:
            <code v-pre>{{ path "id" }}</code>, <code v-pre>{{ fake "email" | json }}</code>.
          </template>
          <template v-else>
            Off: the body is sent as written. On: the body can use request values and fake data.
          </template>
        </p>
      </div>
      <NumberField
        v-if="modelValue.template"
        id="mock-f-seed"
        label="Seed"
        short
        hint="Seed 0: new fake data on every request. Any other number: the same data every time."
        :model-value="modelValue.seed"
        :error="errors.seed"
        :readonly="readOnly"
        @update:model-value="patch({ seed: $event ?? Number.NaN })"
      />

      <div class="mock-rule-form__group">
        <TextArea
          id="mock-f-body"
          ref="bodyField"
          label="Body"
          mono
          rows="8"
          spellcheck="false"
          aria-describedby="mock-hint-body"
          :model-value="modelValue.body"
          :error="errors.body"
          :readonly="readOnly"
          @update:model-value="patch({ body: $event })"
        >
          <template #action>
            <button
              v-if="!readOnly && canFormat && !modelValue.template"
              type="button"
              class="mock-rule-form__link"
              @click="patch({ body: formattedBody || modelValue.body })"
            >
              Format JSON
            </button>
          </template>
        </TextArea>
        <!-- Not the field's #hint: the size stays beside the error about it. -->
        <p
          id="mock-hint-body"
          class="mock-rule-form__hint mock-rule-form__between"
        >
          <span>{{ bodyKind }}</span>
          <span :class="{ 'mock-rule-form__over': bytes > MAX_BODY_BYTES }">{{ bytesText }} / 1 MB</span>
        </p>
      </div>

      <template v-if="modelValue.template">
        <MockTemplateHelpers
          v-if="!readOnly"
          @insert="insertIntoBody"
        />
        <MockTemplatePreview :rule="modelValue" />
      </template>
    </fieldset>

    <div class="mock-rule-form__try">
      <span class="mock-rule-form__legend">Try it</span>
      <code class="mock-rule-form__try-code">{{ sampleUrl }}</code>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.mock-rule-form {
  @apply flex flex-col gap-5;
}

.mock-rule-form__meta,
.mock-rule-form__match {
  @apply flex flex-wrap gap-3;
}

.mock-rule-form__grow {
  @apply flex-1 min-w-[12rem];
}

.mock-rule-form__method {
  @apply w-[7.5rem];
}

// In line with the field beside it, whose label is above.
.mock-rule-form__switch {
  @apply flex items-center self-end h-9;

  @media (max-width: 639px) {
    @apply h-11;
  }
}

.mock-rule-form__group {
  @apply flex flex-col gap-1 min-w-0;
}

.mock-rule-form__template {
  @apply self-start;
}

.mock-rule-form__section {
  @apply flex flex-col gap-3 min-w-0;
}

.mock-rule-form__legend {
  @apply mb-1 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300;
}

.mock-rule-form__hint {
  @apply text-2xs font-normal text-gray-500 dark:text-gray-400;

  code {
    @apply font-mono;
  }
}

.mock-rule-form__between {
  @apply flex justify-between;
}

.mock-rule-form__over {
  @apply text-red-700 dark:text-red-400 font-semibold;
}

.mock-rule-form__chips {
  @apply flex flex-wrap gap-1;
}

.mock-rule-form__chip {
  @apply h-7 px-2 rounded font-mono text-xs border border-gray-300 dark:border-gray-600;
  @apply text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5;

  &[aria-pressed='true'] {
    @apply border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400;
  }

  @media (max-width: 639px) {
    @apply h-11 min-w-11;
  }
}

.mock-rule-form__link {
  @apply text-xs text-blue-700 dark:text-blue-400 hover:underline;

  @media (max-width: 639px) {
    @apply min-h-11;
  }
}

.mock-rule-form__try {
  @apply flex items-center gap-3 p-2 rounded bg-gray-100 dark:bg-gray-900 min-w-0;

  .mock-rule-form__legend {
    @apply mb-0 shrink-0;
  }
}

.mock-rule-form__try-code {
  @apply font-mono text-xs text-gray-800 dark:text-gray-100 truncate;
}
</style>
