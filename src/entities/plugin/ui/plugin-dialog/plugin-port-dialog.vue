<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { askForPort, pluginLink } from '@/shared/lib/plugin-words'
import {
  AppButton,
  AppDialog,
  CodeSnippet,
  EventNote,
  SegmentedControl,
  StatusPanel
} from '@/shared/ui'
import { NumberField, TextField } from '@/shared/ui/fields'
import {
  isPort,
  STARTER_MESSAGE,
  starterPortPlugin,
  suggestName,
  suggestPort,
  usePlugins,
  whyPortClosed
} from '../../lib'
import type { PluginFile } from '../../types'
import { PluginKeepNote } from '../plugin-keep-note'
import { PluginPublishNote } from '../plugin-publish-note'
import PluginAgent from './plugin-agent.vue'
import PluginEditor from './plugin-editor.vue'

// A new plugin with a port of its own: there is no caught request to start
// from. An AI agent writes it, or a person starts from a small working text.
// What was typed stays when the window is closed and opened again.
const props = defineProps<{ present: PluginFile[] }>()
const emit = defineEmits<{ saved: [] }>()

const HOW = [
  { value: 'agent' as const, label: 'With an AI agent' },
  { value: 'hand' as const, label: 'By hand' }
]
const how = ref<'agent' | 'hand'>('agent')

const isOpen = ref(false)
const { listing, plugins, state, load, refresh } = usePlugins({
  every: 2000,
  isActive: () => isOpen.value
})
const dialog = ref<InstanceType<typeof AppDialog> | null>(null)

const savedName = ref('')
const port = ref<number | null>(suggestPort(props.present))
const sender = ref('')
const holder = computed(() =>
  plugins.value.find((p) => p.listen?.port === port.value && p.name !== savedName.value)
)
const portError = computed(() => {
  if (!isPort(port.value)) return 'A number from 1 to 65535.'
  return holder.value ? `The plugin «${holder.value.name}» has this port.` : ''
})
const sentence = computed(() =>
  askForPort({ port: port.value ?? 0, sender: sender.value, isContainer: listing.value?.container })
)

const name = ref(
  suggestName(
    'my-port',
    props.present.map((p) => p.name)
  )
)
const source = ref(starterPortPlugin(port.value ?? 0))
// The text follows the port until somebody changes it.
let starterPort = port.value ?? 0
watch(port, (now) => {
  if (!isPort(now) || source.value !== starterPortPlugin(starterPort)) return
  starterPort = now
  source.value = starterPortPlugin(now)
})

// ---- the file is there ------------------------------------------------------
const saved = computed(() => plugins.value.find((p) => p.name === savedName.value))
// The page behind has a list of its own: the link waits until the plugin is in it.
const isListed = computed(() => props.present.some((p) => p.name === savedName.value))
const said = ref<HTMLElement | null>(null)
const done = async (plugin: PluginFile) => {
  const hadFocus = dialog.value?.el?.contains(document.activeElement)
  savedName.value = plugin.name
  emit('saved')
  await nextTick()
  if (hadFocus) said.value?.focus()
}
const onSaved = async (plugin: PluginFile) => {
  await refresh()
  done(plugin)
}

// The agent's file: a plugin with a port that was not there when the window
// was first opened, or one that has moved to this port since.
let known: Map<string, string> | null = null
watch([plugins, how], ([list]) => {
  if (state.value !== 'ready' || !isOpen.value) return
  known ??= new Map(list.map((p) => [p.name, p.modified_at]))
  if (how.value !== 'agent' || savedName.value) return
  const ours = list.find(
    (p) =>
      p.listen &&
      (!known!.has(p.name) ||
        (known!.get(p.name) !== p.modified_at && p.listen.port === port.value))
  )
  if (ours) done(ours)
})

const open = async (event?: Event) => {
  if (savedName.value) {
    // The next one: from the beginning.
    savedName.value = ''
    known = null
    sender.value = ''
    port.value = suggestPort(plugins.value)
    source.value = starterPortPlugin((starterPort = port.value))
    name.value = suggestName(
      'my-port',
      plugins.value.map((p) => p.name)
    )
  }
  isOpen.value = true
  dialog.value?.open(event, '[aria-pressed="true"]')
  await load()
}
const close = () => dialog.value?.close()
// Loaded by the first press, so it opens itself.
onMounted(() => open())
defineExpose({ open })

// A line of text: what the starter reads. An agent's plugin may want other bytes.
const hello = computed(
  () => `printf 'hello\\n' | nc ${window.location.hostname} ${saved.value?.listen?.port}`
)
const isEditorShown = computed(
  () => how.value === 'hand' && !savedName.value && state.value !== 'error'
)
</script>

<template>
  <AppDialog
    ref="dialog"
    title="New plugin with a port"
    :width="isEditorShown ? 'xl' : 'lg'"
    data-test="plugin-port-dialog"
    @closed="isOpen = false"
  >
    <div
      v-if="savedName"
      ref="said"
      class="plugin-port__done"
      tabindex="-1"
      role="status"
      data-test="plugin-saved"
    >
      <EventNote
        v-if="saved?.listen?.reason"
        tone="err"
      >
        <b>The plugin «{{ savedName }}» is saved, but its port is not open.</b>
        {{ whyPortClosed(saved.listen) }}
      </EventNote>
      <EventNote
        v-else-if="saved?.listen?.open"
        icon="check"
      >
        <b>The plugin «{{ savedName }}» is saved and listens on port {{ saved.listen.port }}.</b>
        Every message it gets comes as a card.
        <CodeSnippet
          v-if="how === 'hand'"
          class="plugin-port__hello"
          language="bash"
          :code="hello"
        />
      </EventNote>
      <EventNote
        v-else
        icon="check"
      >
        <b>The plugin «{{ savedName }}» is saved.</b> Its port opens in a moment.
      </EventNote>
      <PluginPublishNote
        v-if="listing?.container && saved?.listen"
        :port="saved.listen.port"
      />
      <PluginKeepNote :listing="listing" />
    </div>
    <StatusPanel
      v-else-if="state === 'error'"
      compact
      tone="error"
      title="Could not load the plugins"
      text="Buggregator did not answer."
      action-label="Try again"
      @action="load"
    />
    <template v-else>
      <p class="plugin-port__lead">
        For a program that does not send HTTP: a device, a log, a protocol of your own. The plugin
        listens on a TCP port, makes a card of each message and can answer it.
      </p>
      <SegmentedControl
        v-model="how"
        :options="HOW"
        label="How"
        class="plugin-port__how"
        test-prefix="plugin-how-"
      />
      <template v-if="how === 'agent'">
        <div class="plugin-port__fields">
          <NumberField
            v-model="port"
            label="Port"
            :error="portError"
            data-test="plugin-port-field"
          />
          <TextField
            v-model="sender"
            label="What sends to it"
            label-note="optional"
            hint="Say where an example is: a file, a link to the protocol, the code that sends."
            data-test="plugin-sender-field"
          />
        </div>
        <PluginAgent
          v-if="!portError"
          :sentence="sentence"
        >
          Your agent writes the plugin, tries it on examples and shows you the card and the reply.
        </PluginAgent>
      </template>
      <PluginEditor
        v-else
        v-model:name="name"
        v-model:source="source"
        :samples="[]"
        port
        :first-bytes="STARTER_MESSAGE"
        @saved="onSaved"
      />
    </template>

    <template
      v-if="savedName && isListed"
      #footer
    >
      <AppButton
        size="form"
        :to="pluginLink(savedName)"
        variant="primary"
        data-test="plugin-open-saved"
        @click="close"
      >
        Open the plugin
      </AppButton>
    </template>
  </AppDialog>
</template>

<style lang="scss" scoped>
.plugin-port__how {
  align-self: flex-start;
}

.plugin-port__lead {
  font-size: 13px;
}

.plugin-port__fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;

  @media (min-width: 640px) {
    grid-template-columns: 10rem minmax(0, 1fr);
  }
}

.plugin-port__done {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;

  &:focus {
    outline: none;
  }
}

.plugin-port__hello {
  margin-top: 6px;
}
</style>
