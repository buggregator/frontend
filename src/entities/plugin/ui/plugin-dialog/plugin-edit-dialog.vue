<script lang="ts" setup>
import { onMounted, ref, watch } from 'vue'
import { AppButton, AppDialog, CopyButton, EventNote } from '@/shared/ui'
import type { PluginFile, PluginSample } from '../../types'
import PluginEditor from './plugin-editor.vue'

// The text of a saved plugin. Somebody else, an agent too, may save the same
// file meanwhile: what is typed here stays, and the window says so.
// `port`: it has a port of its own; `sentence` asks an AI agent for the change.
type Props = {
  name: string
  source: string
  samples: PluginSample[]
  start?: { id: string } | null
  port?: boolean
  sentence?: string
}
const props = defineProps<Props>()
const emit = defineEmits<{ saved: [plugin: PluginFile] }>()

const dialog = ref<InstanceType<typeof AppDialog> | null>(null)
const name = ref(props.name)
const text = ref(props.source)

// The text this one was started from.
let base = props.source
const isChanged = ref(false)
const takeNew = () => {
  base = text.value = props.source
  isChanged.value = false
}
watch(
  () => props.source,
  (source) => {
    if (text.value === base || text.value === source) takeNew()
    else isChanged.value = true
  }
)

const onSaved = (plugin: PluginFile) => {
  base = text.value
  isChanged.value = false
  dialog.value?.close()
  emit('saved', plugin)
}
const open = (event?: Event) => dialog.value?.open(event, 'textarea')
// Loaded by the first press, so it opens itself.
onMounted(() => open())
defineExpose({ open })
</script>

<template>
  <AppDialog
    ref="dialog"
    :title="`Edit ${name}`"
    width="xl"
    data-test="plugin-edit-dialog"
  >
    <EventNote
      v-if="isChanged"
      tone="warn"
      role="status"
      data-test="plugin-changed"
    >
      <b>The file has changed since you opened it.</b> Your text is kept. Saving it replaces the new
      one, which stays among the earlier versions.
      <AppButton @click="takeNew">
        Drop mine, show the new one
      </AppButton>
    </EventNote>
    <p
      v-if="sentence"
      class="plugin-edit__agent"
    >
      Your AI agent can do it for you:
      <CopyButton
        primary
        icon="agent"
        label="Copy for your AI agent"
        hint="A sentence that asks your agent to change the plugin"
        :text="sentence"
      />
    </p>
    <PluginEditor
      v-model:name="name"
      v-model:source="text"
      :samples="samples"
      :start="start"
      :port="port"
      existing
      @saved="onSaved"
    />
  </AppDialog>
</template>

<style lang="scss" scoped>
.plugin-edit__agent {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  font-size: 13px;
}
</style>
