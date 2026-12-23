<script lang="ts" setup>
import { computed, nextTick, ref, watch } from 'vue'
import { CheckField, FileField, SelectField, TextArea, TextField } from '@/shared/ui'
import { buildImport, emptyImportDraft } from '../../lib/mock-openapi'
import type { MockOpenAPIErrors, MockOpenAPIImport, MockOpenAPIResult } from '../../types'

type Props = {
  projects?: string[]
  // editable rules per existing group: a re-import replaces them
  groups?: Map<string, number>
  errors?: MockOpenAPIErrors
  busy?: boolean
  result?: MockOpenAPIResult | null
}

const props = withDefaults(defineProps<Props>(), {
  projects: () => [],
  groups: () => new Map(),
  errors: () => ({}),
  busy: false,
  result: null
})

// The page owns the footer: its submit button points at this form by id.
const emit = defineEmits<{ submit: [input: MockOpenAPIImport] }>()

// The server takes up to 5 MB of spec text.
const MAX_SPEC_BYTES = 5 * 1024 * 1024

const draft = ref(emptyImportDraft())
const fileError = ref('')
const file = ref<File | null>(null)

// Set when Import is pressed with nothing to import; cleared by typing.
const missing = ref(false)
watch(
  () => [draft.value.spec, draft.value.url, draft.value.source],
  () => (missing.value = false)
)

const specError = computed(
  () =>
    props.errors.spec ||
    (missing.value && draft.value.source === 'paste' ? 'Paste a spec or load a file.' : '')
)
const urlError = computed(
  () =>
    props.errors.url ||
    props.errors.spec ||
    (missing.value && draft.value.source === 'url' ? 'Enter the spec URL.' : '')
)
const form = ref<HTMLFormElement | null>(null)
const projectOptions = computed(() => [
  { value: '', label: 'Every project' },
  ...props.projects.map((value) => ({ value }))
])
const groupNames = computed(() => [...props.groups.keys()])
const replaces = computed(() => props.groups.get(draft.value.group.trim()) || 0)
const canSubmit = computed(() =>
  draft.value.source === 'url' ? !!draft.value.url.trim() : !!draft.value.spec.trim()
)

const readFile = async (picked: File | null) => {
  if (!picked) return
  file.value = picked
  if (picked.size > MAX_SPEC_BYTES) {
    fileError.value = `${picked.name} is larger than 5 MB.`
    return
  }
  fileError.value = ''
  draft.value.spec = await picked.text()
}
// The browser forgets the file, so the same one can be loaded again.
const forgetFile = (e: Event) => ((e.target as HTMLInputElement).value = '')

const submit = async () => {
  if (props.busy) return
  if (!canSubmit.value) {
    missing.value = true
    await nextTick()
    // focus reads the message out (aria-describedby)
    form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  emit('submit', buildImport(draft.value))
}
</script>

<template>
  <div
    v-if="result"
    class="mock-import"
  >
    <p
      class="mock-import__done"
      role="status"
    >
      Imported <b>{{ result.rules.length }} {{ result.rules.length === 1 ? 'rule' : 'rules' }}</b>
      from <b>{{ result.title || 'the spec' }}</b> into group <code>{{ result.group }}</code>. They
      run after your other rules.
    </p>
    <div
      v-if="result.skipped.length"
      class="mock-import__section"
    >
      <h3 class="mock-import__legend">
        Skipped {{ result.skipped.length }}
      </h3>
      <ul class="mock-import__skipped">
        <li
          v-for="s in result.skipped"
          :key="`${s.method} ${s.path}`"
        >
          <code>{{ s.method }} {{ s.path }}</code>
          <span>{{ s.reason }}</span>
        </li>
      </ul>
    </div>
  </div>

  <form
    v-else
    id="mock-import-form"
    ref="form"
    class="mock-import"
    novalidate
    @submit.prevent="submit"
  >
    <p class="mock-import__hint">
      One rule per operation of an OpenAPI 3.0 or 3.1 spec, YAML or JSON. Bodies come from the
      spec's examples, or from its schemas as templates with fake data.
    </p>

    <fieldset class="mock-import__section">
      <legend class="mock-import__legend">
        Spec
      </legend>
      <div
        class="mock-import__tabs"
        role="group"
        aria-label="Spec source"
      >
        <button
          type="button"
          class="mock-import__tab"
          :aria-pressed="draft.source === 'paste'"
          @click="draft.source = 'paste'"
        >
          Paste or file
        </button>
        <button
          type="button"
          class="mock-import__tab"
          :aria-pressed="draft.source === 'url'"
          @click="draft.source = 'url'"
        >
          URL
        </button>
      </div>

      <template v-if="draft.source === 'paste'">
        <TextArea
          id="mock-i-spec"
          v-model="draft.spec"
          label="Spec text"
          mono
          rows="12"
          spellcheck="false"
          placeholder="openapi: 3.0.3&#10;info:&#10;  title: Shop API&#10;paths:&#10;  /users/{id}: …"
          :error="specError"
        />
        <FileField
          label="Or load a file"
          accept=".yaml,.yml,.json,application/json,application/yaml,text/yaml"
          :model-value="file"
          :error="fileError"
          @update:model-value="readFile"
          @change="forgetFile"
        />
      </template>

      <TextField
        v-else
        id="mock-i-url"
        v-model="draft.url"
        label="Spec URL"
        label-note="http or https, up to 5 MB"
        type="url"
        inputmode="url"
        mono
        placeholder="https://petstore3.swagger.io/api/v3/openapi.json"
        :error="urlError"
      />
    </fieldset>

    <fieldset class="mock-import__section">
      <legend class="mock-import__legend">
        Rules
      </legend>
      <div class="mock-import__row">
        <div class="mock-import__project">
          <SelectField
            id="mock-i-project"
            v-model="draft.project"
            label="Project"
            size="md"
            :options="projectOptions"
            :error="errors.project"
          />
        </div>
        <div class="mock-import__group">
          <TextField
            id="mock-i-group"
            v-model="draft.group"
            label="Group"
            mono
            list="mock-i-groups"
            :error="errors.group"
            :aria-describedby="replaces ? 'mock-i-group-hint mock-i-group-warn' : 'mock-i-group-hint'"
          />
          <span
            id="mock-i-group-hint"
            class="mock-import__hint"
          >Empty = {{ draft.project ? `openapi:${draft.project}:<title of the spec>` : 'openapi:<title of the spec>' }}</span>
          <datalist id="mock-i-groups">
            <option
              v-for="g in groupNames"
              :key="g"
              :value="g"
            />
          </datalist>
        </div>
      </div>
      <p
        v-if="replaces"
        id="mock-i-group-warn"
        class="mock-import__warn"
      >
        Group <code>{{ draft.group.trim() }}</code> has {{ replaces }}
        {{ replaces === 1 ? 'rule' : 'rules' }}. The import replaces
        {{ replaces === 1 ? 'it' : 'them' }}: changes you made there are lost.
      </p>
      <p
        v-else
        class="mock-import__hint"
      >
        Importing into a group that exists replaces its rules.
      </p>

      <CheckField
        v-model="draft.fromServers"
        class="mock-import__check"
        label="Put the path of the spec's servers[0].url in front of every path"
      />
      <TextField
        v-if="!draft.fromServers"
        id="mock-i-base"
        v-model="draft.basePath"
        label="Base path"
        label-note="empty = paths as in the spec"
        mono
        placeholder="/api/v1"
        :error="errors.base_path"
      />
    </fieldset>
  </form>
</template>

<style lang="scss" scoped>
.mock-import {
  @apply flex flex-col gap-5;
}

.mock-import__section {
  @apply flex flex-col gap-3 min-w-0;
}

.mock-import__legend {
  @apply mb-1 text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-300;
}

.mock-import__tabs {
  @apply flex gap-1 border-b border-gray-300 dark:border-gray-600;
}

.mock-import__tab {
  @apply h-8 px-3 text-xs font-medium rounded-t border-b-2 border-transparent;
  @apply text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:focus-visible:outline-blue-400;

  &[aria-pressed='true'] {
    @apply border-blue-600 text-blue-700 dark:border-blue-400 dark:text-blue-400;
  }

  @media (max-width: 639px) {
    @apply h-11;
  }
}

.mock-import__row {
  @apply flex flex-col sm:flex-row sm:flex-wrap gap-3;
}

.mock-import__project {
  @apply sm:w-48;
}

.mock-import__group {
  @apply flex flex-col gap-1 min-w-0 sm:flex-1 sm:min-w-[12rem];
}

.mock-import__check {
  @apply self-start;
}

.mock-import__hint {
  @apply text-2xs font-normal text-gray-500 dark:text-gray-400;

  code {
    @apply font-mono;
  }
}

.mock-import__warn {
  @apply text-xs text-amber-800 dark:text-amber-300;

  code {
    @apply font-mono;
  }
}

.mock-import__done {
  @apply text-sm text-gray-800 dark:text-gray-100;

  code {
    @apply font-mono text-xs;
  }
}

.mock-import__skipped {
  @apply flex flex-col gap-2 text-xs;

  li {
    @apply flex flex-col gap-0.5;
  }

  code {
    @apply font-mono break-all text-gray-800 dark:text-gray-100;
  }

  span {
    @apply text-gray-600 dark:text-gray-300;
  }
}
</style>
