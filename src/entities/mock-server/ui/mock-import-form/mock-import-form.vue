<script lang="ts" setup>
import { computed, nextTick, ref, watch } from 'vue'
import { CheckField, FileField, SegmentedControl, SelectField, TextArea, TextField } from '@/shared/ui'
import { buildImport, emptyImportDraft, type MockImportDraft } from '../../lib/mock-openapi'
import type { MockOpenAPIErrors, MockOpenAPIImport } from '../../types'

type Props = {
  projects?: string[]
  // the groups that exist, to add to
  groups?: string[]
  errors?: MockOpenAPIErrors
  busy?: boolean
  // where the spec is taken from at first
  source?: MockImportDraft['source']
  // The spec of this service, for its group: nothing else to set.
  service?: string
}

const props = withDefaults(defineProps<Props>(), {
  projects: () => [],
  groups: () => [],
  errors: () => ({}),
  busy: false,
  source: 'url',
  service: ''
})

// The panel owns the footer: its submit button points at this form by id.
const emit = defineEmits<{ submit: [input: MockOpenAPIImport] }>()

// The server takes up to 20 MB of JSON and 10 MB of YAML; it says so itself
// for the latter.
const MAX_SPEC_MB = 20

const SOURCES = [
  { value: 'url' as const, label: 'Address' },
  { value: 'file' as const, label: 'File' },
  { value: 'text' as const, label: 'Text' }
]

const draft = ref({ ...emptyImportDraft(), source: props.source })
const fileError = ref('')
const file = ref<File | null>(null)

// Set when «Show methods» is pressed with nothing to read; cleared by typing.
const missing = ref(false)
watch(
  () => [draft.value.spec, draft.value.url, draft.value.source],
  () => (missing.value = false)
)

const wrong = (source: MockImportDraft['source'], server: string | undefined, text: string) =>
  draft.value.source === source ? server || (missing.value ? text : '') : ''
const urlError = computed(() => wrong('url', props.errors.url || props.errors.spec, 'Enter the address of the description.'))
const specError = computed(() => wrong('text', props.errors.spec, 'Paste a description.'))
const loadError = computed(() => fileError.value || wrong('file', props.errors.spec, 'Choose a file.'))

const form = ref<HTMLFormElement | null>(null)
const projectOptions = computed(() => [
  { value: '', label: 'Every project' },
  ...props.projects.map((value) => ({ value }))
])
const canSubmit = computed(() =>
  draft.value.source === 'url' ? !!draft.value.url.trim() : !!draft.value.spec.trim()
)

const readFile = async (picked: File | null) => {
  if (!picked) return
  file.value = picked
  if (picked.size > MAX_SPEC_MB * 1024 * 1024) {
    fileError.value = `${picked.name} is larger than ${MAX_SPEC_MB} MB.`
    draft.value.spec = ''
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
  <form
    id="mock-import-form"
    ref="form"
    class="mock-import"
    novalidate
    @submit.prevent="submit"
  >
    <p class="mock-import__lead">
      <template v-if="service">
        The OpenAPI description of {{ service }}, YAML or JSON.
      </template>
      <template v-else>
        Any OpenAPI 3 description, YAML or JSON.
      </template>
      You choose the methods on the next screen.
    </p>

    <SegmentedControl
      v-model="draft.source"
      class="mock-import__source"
      label="Where it is"
      test-prefix="mock-import-"
      :options="SOURCES"
    />

    <TextField
      v-if="draft.source === 'url'"
      id="mock-i-url"
      v-model="draft.url"
      label="Address of the description"
      type="url"
      inputmode="url"
      mono
      placeholder="https://petstore3.swagger.io/api/v3/openapi.json"
      :error="urlError"
    />
    <FileField
      v-else-if="draft.source === 'file'"
      label="File, up to 20 MB"
      accept=".yaml,.yml,.json,application/json,application/yaml,text/yaml"
      :model-value="file"
      :error="loadError"
      @update:model-value="readFile"
      @change="forgetFile"
    />
    <TextArea
      v-else
      id="mock-i-spec"
      v-model="draft.spec"
      label="Text of the description"
      mono
      rows="12"
      spellcheck="false"
      placeholder="openapi: 3.0.3&#10;info:&#10;  title: Shop API&#10;paths:&#10;  /users/{id}: …"
      :error="specError"
    />

    <details
      v-if="!service"
      class="mock-import__more"
      :open="!!(errors.project || errors.group || errors.base_path) || undefined"
    >
      <summary>Project, group and base path</summary>
      <div class="mock-import__options">
        <SelectField
          id="mock-i-project"
          v-model="draft.project"
          label="Project"
          size="md"
          :options="projectOptions"
          :error="errors.project"
        />
        <div class="mock-import__group">
          <TextField
            id="mock-i-group"
            v-model="draft.group"
            label="Group"
            mono
            list="mock-i-groups"
            :error="errors.group"
            aria-describedby="mock-i-group-hint"
          />
          <span
            id="mock-i-group-hint"
            class="mock-import__hint"
          >Empty = {{ draft.project ? `openapi:${draft.project}:<title of the spec>` : 'openapi:<title of the spec>' }}</span>
          <datalist id="mock-i-groups">
            <option
              v-for="g in groups"
              :key="g"
              :value="g"
            />
          </datalist>
        </div>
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
      </div>
    </details>
  </form>
</template>

<style lang="scss" scoped>
.mock-import,
.mock-import__options {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.mock-import__lead {
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.5;
}

.mock-import__source,
.mock-import__check {
  align-self: flex-start;
}

.mock-import__more summary {
  color: var(--text-2);
  font-size: 13px;
  cursor: pointer;
}

.mock-import__options {
  margin-top: 12px;
}

.mock-import__group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.mock-import__hint {
  color: var(--text-3);
  font-size: 12px;
}
</style>
