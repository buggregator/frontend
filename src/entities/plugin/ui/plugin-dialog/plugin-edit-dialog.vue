<script lang="ts" setup>
import { onMounted, ref } from 'vue'
import { AppDialog } from '@/shared/ui'
import type { PluginFile, PluginSample } from '../../types'
import PluginEditor from './plugin-editor.vue'

// The text of a saved plugin. The parent gives a `key` per text it opens.
type Props = { name: string; source: string; samples: PluginSample[] }
const props = defineProps<Props>()
const emit = defineEmits<{ saved: [plugin: PluginFile] }>()

const dialog = ref<InstanceType<typeof AppDialog> | null>(null)
const name = ref(props.name)
const text = ref(props.source)

const onSaved = (plugin: PluginFile) => {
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
    <PluginEditor
      v-model:name="name"
      v-model:source="text"
      :samples="samples"
      existing
      @saved="onSaved"
    />
  </AppDialog>
</template>
