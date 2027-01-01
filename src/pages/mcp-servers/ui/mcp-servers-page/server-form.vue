<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { nameError, urlError, useMcpApi, type McpServer, type McpServerDetail } from '@/entities/mcp'
import { useEventsStore } from '@/shared/stores'
import { AppButton, AppDialog, SelectField, TextField } from '@/shared/ui'

// Adds a server with an address, or changes the address of one added here.
// `open(event)` adds, `open(event, server)` changes.
const emit = defineEmits<{ saved: [server: McpServerDetail] }>()

const api = useMcpApi()
const { projects, activeProjectKey } = storeToRefs(useEventsStore())
const dialog = useTemplateRef<InstanceType<typeof AppDialog>>('dialog')

const changed = ref<McpServer | null>(null)
const name = ref('')
const url = ref('')
const project = ref('')
const isTried = ref(false)
const isSaving = ref(false)
const refusal = ref('')
// Each opening of the form: what was sent from an earlier one no longer touches it.
let opening = 0
// The server that has the name already: saving would change it.
const taken = ref<McpServer>()

const takenError = (wanted: string) =>
  wanted === taken.value?.name ? `«${wanted}» is taken by a server of the project ${taken.value.project}. Change that one, or take another name.` : ''
const errors = computed(() => ({
  name: changed.value ? '' : nameError(name.value.trim()) || takenError(name.value.trim()),
  url: urlError(url.value.trim(), changed.value?.target)
}))
const shownErrors = computed(() => (isTried.value ? errors.value : { name: '', url: '' }))
const projectOptions = computed(() => projects.value.available.map((p) => ({ value: p.key, label: p.name })))
const asksProject = computed(() => !changed.value && projectOptions.value.length > 1)

const leave = () => {
  opening += 1
  isSaving.value = false
}
const open = (event?: Event, server: McpServer | null = null) => {
  leave()
  changed.value = server
  const ofNew = activeProjectKey.value ?? projects.value.available.find((p) => p.is_default)?.key ?? ''
  name.value = server?.name ?? ''
  url.value = server?.target ?? ''
  project.value = ofNew
  isTried.value = false
  taken.value = undefined
  refusal.value = ''
  dialog.value?.open(event, server ? '[data-field="url"]' : '[data-field="name"]')
}
defineExpose({ open })

// Of every project: the address /mcp/<name> is one for all. A program is told by the server.
const findTaken = async (wanted: string) =>
  (await api.servers()).find((s) => s.name === wanted && s.transport === 'http')

const focusWrong = async () => {
  const wrong = errors.value.name ? 'name' : errors.value.url ? 'url' : ''
  if (!wrong) return false
  await nextTick()
  dialog.value?.el?.querySelector<HTMLElement>(`[data-field="${wrong}"]`)?.focus()
  return true
}

const save = async () => {
  if (isSaving.value) return
  isTried.value = true
  refusal.value = ''
  if (await focusWrong()) return
  isSaving.value = true
  // As it was sent: the fields may change while the server answers.
  const mine = opening
  const isNew = !changed.value
  const wanted = name.value.trim()
  const server = { url: url.value.trim(), project: isNew ? project.value || undefined : undefined }
  try {
    if (isNew) {
      const other = await findTaken(wanted)
      if (mine !== opening) return
      taken.value = other
      if (other) {
        await focusWrong()
        return
      }
    }
    emit('saved', await api.saveServer(wanted, server))
    if (mine === opening) dialog.value?.close()
  } catch (e) {
    if (mine === opening) refusal.value = e instanceof Error ? e.message : String(e)
  } finally {
    if (mine === opening) isSaving.value = false
  }
}
</script>

<template>
  <AppDialog
    ref="dialog"
    :title="changed ? `Change ${changed.name}` : 'Add an MCP server'"
    width="sm"
    form
    data-test="mcp-server-form"
    @submit="save"
    @closed="leave"
  >
    <TextField
      v-if="!changed"
      v-model="name"
      label="Name"
      hint="Your agent will find the server by it: /mcp/shop"
      placeholder="shop"
      mono
      autocomplete="off"
      spellcheck="false"
      data-field="name"
      :error="shownErrors.name"
    />
    <TextField
      v-model="url"
      label="Address of the server"
      hint="Where it answers now. If Buggregator runs in Docker and the server on your machine, write host.docker.internal."
      placeholder="http://127.0.0.1:3000/mcp"
      mono
      autocomplete="off"
      spellcheck="false"
      data-field="url"
      :error="shownErrors.url"
    />
    <SelectField
      v-if="asksProject"
      v-model="project"
      label="Project"
      :options="projectOptions"
    />
    <p
      v-if="refusal"
      class="server-form__refusal"
      role="alert"
    >
      {{ refusal }}
    </p>
    <template #footer>
      <AppButton
        size="form"
        @click="dialog?.close()"
      >
        Cancel
      </AppButton>
      <AppButton
        size="form"
        variant="primary"
        type="submit"
        :busy="isSaving"
      >
        {{ changed ? 'Save' : 'Add' }}
      </AppButton>
    </template>
  </AppDialog>
</template>

<style lang="scss" scoped>
.server-form__refusal {
  color: var(--err);
  font-size: 13px;
  overflow-wrap: anywhere;
}
</style>
