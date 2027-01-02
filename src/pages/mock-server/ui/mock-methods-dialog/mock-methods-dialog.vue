<script lang="ts" setup>
import { computed, nextTick, reactive, ref } from 'vue'
import {
  failureOf,
  MockApiError,
  MockImportForm,
  MockMethodList,
  MockServiceFailure,
  serviceGroup,
  useMethodPicker,
  useMockRequests,
  type MockFailure,
  type MockMethodSource,
  type MockOpenAPIErrors,
  type MockOpenAPIImport,
  type MockOpenAPIResult,
  type MockOpenAPISkip,
  type MockRule,
  type MockService
} from '@/entities/mock-server'
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton, AppDialog, SkeletonLoader } from '@/shared/ui'

// The panel at the right: the methods of a service or of one's own spec, and
// before that the form that says where the spec is.
type Props = {
  rules: MockRule[]
  projects: string[]
  addToGroup: (input: MockOpenAPIImport, signal?: AbortSignal) => Promise<MockOpenAPIResult>
  removeRules: (ids: string[]) => Promise<void>
}
export interface MockMethodsSaved {
  source: MockMethodSource
  group: string
  name: string
  basePath: string
  skipped: MockOpenAPISkip[]
}
const props = defineProps<Props>()
const emit = defineEmits<{
  saved: [result: MockMethodsSaved]
  counted: [group: string, total: number]
  // a save that failed after the panel was closed
  failed: [message: string]
}>()

type Step = 'form' | 'loading' | 'methods' | 'failed'
const step = ref<Step>('form')
const source = ref<MockMethodSource>({ input: {} })
const title = ref('')
const failure = ref<MockFailure | null>(null)
const formErrors = ref<MockOpenAPIErrors>({})
const formKey = ref(0)
const formSource = ref<'url' | 'file'>('url')
const fromForm = ref(false)
const busy = ref(false)
const saveError = ref('')

const { getOperations } = useMockRequests()
const picker = reactive(useMethodPicker(() => props.rules))
const dialog = ref<InstanceType<typeof AppDialog> | null>(null)
let request: AbortController | null = null
// Told once the dialog is closed: it gives the focus back to its opener first.
let saved: MockMethodsSaved | null = null

// A save belongs to the opening it was pressed in: the panel may be closed, or
// show another service, when it ends.
let opening = 0
const basePath = ref('')

const service = computed(() => source.value.service)
const heading = computed(() => {
  if (step.value === 'form') return service.value ? `${service.value.name} from a file` : 'Your own API'
  return `${title.value} methods`
})
const groups = computed(() => [...new Set(props.rules.flatMap((r) => (r.group && !r.read_only ? [r.group] : [])))])

const usualOf = (operations: { operation: string; recommended: boolean }[]): string[] => {
  const known = service.value
  if (known) {
    // A file of the service has no marks: the service's own list says it.
    return operations.filter((op) => op.recommended || known.operations.includes(op.operation)).map((op) => op.operation)
  }
  return []
}

// Reads the spec; false: stopped or failed.
const list = async (): Promise<boolean> => {
  request?.abort()
  const mine = (request = new AbortController())
  busy.value = true
  try {
    const found = await getOperations(source.value.input, mine.signal)
    if (request !== mine) return false
    basePath.value = found.base_path
    title.value = service.value?.name ?? (found.title || 'Your API')
    picker.start({
      operations: found.operations,
      group: found.group,
      project: source.value.input.project ?? '',
      usual: usualOf(found.operations)
    })
    // A spec of one's own: all of it, when there is room.
    if (!service.value && !picker.stored.size && found.operations.length <= picker.fits) picker.tickAll()
    emit('counted', found.group, found.operations.length)
    step.value = 'methods'
    // The panel opened on «Close», there was no field yet.
    await nextTick()
    dialog.value?.el?.querySelector<HTMLElement>('.mock-method-list input')?.focus()
    return true
  } catch (e) {
    if (request !== mine) return false
    failure.value = failureOf(e)
    if (fromForm.value) formErrors.value = e instanceof MockApiError && Object.keys(e.fields).length ? e.fields : { [source.value.input.url ? 'url' : 'spec']: failure.value.message }
    else step.value = 'failed'
    return false
  } finally {
    if (request === mine) busy.value = false
  }
}

const begin = (next: MockMethodSource, first: Step) => {
  source.value = next
  title.value = next.service?.name ?? 'Your API'
  step.value = first
  formErrors.value = {}
  saveError.value = ''
}

const load = () => {
  fromForm.value = false
  step.value = 'loading'
  return list()
}

const openMethods = async (next: MockMethodSource, event?: Event) => {
  begin(next, 'loading')
  dialog.value?.open(event)
  await load()
}

const showForm = (from: 'url' | 'file', known?: MockService) => {
  begin({ input: {}, service: known }, 'form')
  formSource.value = from
  formKey.value++
}
const openForm = (event?: Event, known?: MockService) => {
  showForm(known ? 'file' : 'url', known)
  dialog.value?.open(event)
}

const readForm = async (input: MockOpenAPIImport) => {
  fromForm.value = true
  formErrors.value = {}
  const known = service.value
  source.value = { service: known, input: known ? { ...input, group: serviceGroup(known) } : input }
  await list()
}

const saveLabel = computed(() => {
  const add = picker.added.length
  const off = picker.removed.length
  if (!add && !off) return 'No changes'
  if (!picker.stored.size) return `Create ${countOf(add, 'rule')}`
  const parts = [add && `add ${add.toLocaleString('en-US')}`, off && `take off ${off.toLocaleString('en-US')}`]
  return `Save: ${parts.filter(Boolean).join(', ')}`
})

const save = async () => {
  if (!picker.canSave || busy.value) return
  const mine = opening
  const result: MockMethodsSaved = {
    source: source.value,
    group: picker.group,
    name: title.value,
    basePath: basePath.value,
    skipped: []
  }
  busy.value = true
  saveError.value = ''
  const added = [...picker.added]
  const removed = [...picker.removedRules]
  try {
    // Off first: at the limit the new ones fit only into the freed room.
    if (removed.length) await props.removeRules(removed)
    if (added.length) {
      const made = await props.addToGroup({ ...result.source.input, group: result.group, operations: added })
      result.skipped = made.skipped
    }
    if (mine !== opening) return
    saved = result
    dialog.value?.close()
  } catch (e) {
    const { message } = failureOf(e)
    if (mine === opening) saveError.value = message
    else emit('failed', `Could not save the methods of ${result.name}: ${message}`)
  } finally {
    if (mine === opening) busy.value = false
  }
}

const onClosed = () => {
  opening++
  request?.abort()
  request = null
  busy.value = false
  if (saved) emit('saved', saved)
  saved = null
}

defineExpose({ openMethods, openForm })
</script>

<template>
  <AppDialog
    ref="dialog"
    :title="heading"
    side
    class="mock-methods-dialog"
    data-test="mock-methods"
    @closed="onClosed"
  >
    <MockImportForm
      v-show="step === 'form'"
      :key="formKey"
      :projects="projects"
      :groups="groups"
      :errors="formErrors"
      :busy="busy"
      :source="formSource"
      :service="service?.name"
      @submit="readForm"
    />

    <template v-if="step === 'loading'">
      <p
        class="mock-methods-dialog__status"
        role="status"
      >
        Getting the methods of {{ title }}.
      </p>
      <SkeletonLoader
        variant="card"
        :rows="6"
        :aria-label="`Loading the methods of ${title}`"
      />
    </template>

    <MockServiceFailure
      v-else-if="step === 'failed' && failure && service"
      :service="service"
      :failure="failure"
      @retry="load"
      @file="showForm('file', service)"
      @close="dialog?.close()"
    />
    <p
      v-else-if="step === 'failed' && failure"
      class="mock-methods-dialog__error"
      role="alert"
    >
      {{ failure.message }}
    </p>

    <MockMethodList
      v-else-if="step === 'methods'"
      :picker="picker"
      :name="title"
    />

    <template
      v-if="step === 'form' || step === 'methods'"
      #footer
    >
      <template v-if="step === 'form'">
        <AppButton
          size="form"
          @click="dialog?.close()"
        >
          Cancel
        </AppButton>
        <AppButton
          variant="primary"
          size="form"
          type="submit"
          form="mock-import-form"
          :busy="busy"
        >
          {{ busy ? 'Reading…' : 'Show methods' }}
        </AppButton>
      </template>
      <template v-else>
        <p
          v-if="saveError"
          class="mock-methods-dialog__error mock-methods-dialog__wide"
          role="alert"
        >
          {{ saveError }}
        </p>
        <p
          class="mock-methods-dialog__count"
          :class="{ 'mock-methods-dialog__error': picker.excess }"
          role="status"
        >
          <template v-if="picker.excess">
            <b>{{ picker.ticked.size.toLocaleString('en-US') }} ticked, {{ picker.fits }} fit.</b>
            A project holds 500 rules: untick {{ picker.excess.toLocaleString('en-US') }}.
          </template>
          <template v-else-if="picker.ticked.size">
            <b>{{ countOf(picker.ticked.size, 'rule') }}.</b>
            {{ picker.others ? `With your ${picker.others}: ` : '' }}{{ picker.ticked.size + picker.others }} of 500
          </template>
          <template v-else-if="picker.stored.size">
            Nothing ticked. To remove {{ title }}, delete its group.
          </template>
          <template v-else>
            Nothing ticked.
          </template>
        </p>
        <AppButton
          v-if="fromForm"
          size="form"
          @click="step = 'form'"
        >
          Back
        </AppButton>
        <AppButton
          variant="primary"
          size="form"
          :disabled="!picker.canSave"
          :busy="busy"
          data-test="mock-methods-save"
          @click="save"
        >
          {{ busy ? 'Saving…' : saveLabel }}
        </AppButton>
      </template>
    </template>
  </AppDialog>
</template>

<style lang="scss" scoped>
.mock-methods-dialog {
  background: var(--page);

  @media (min-width: 640px) {
    width: min(560px, 100%);
  }
}

.mock-methods-dialog__status,
.mock-methods-dialog__count {
  color: var(--text-2);
  font-size: 13px;
}

.mock-methods-dialog__count {
  flex: 1;

  b {
    font-weight: 600;
  }

  @media (max-width: 639px) {
    flex: 1 0 100%;
  }
}

.mock-methods-dialog__error {
  color: var(--err);
  font-size: 13px;
  overflow-wrap: anywhere;
}

.mock-methods-dialog__wide {
  flex: 1 0 100%;
}
</style>
