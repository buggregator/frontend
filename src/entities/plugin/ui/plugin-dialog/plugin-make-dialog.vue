<script lang="ts" setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { askForCard, pluginLink } from '@/shared/lib/plugin-words'
import { AppButton, AppDialog, EventNote, SegmentedControl, StatusPanel } from '@/shared/ui'
import {
  starterPlugin,
  suggestName,
  usePlugins,
  usePluginsApi,
  type CaughtRequest
} from '../../lib'
import type { PluginFile, PluginSample } from '../../types'
import { PluginKeepNote } from '../plugin-keep-note'
import PluginAgent from './plugin-agent.vue'
import PluginEditor from './plugin-editor.vue'

// «Make a card» of a caught request: an AI agent does it, or a person starts
// from a small working text. The parent gives a `key` per request; what was
// typed stays when the window is closed and opened again.
type Props = { request: CaughtRequest; samples: PluginSample[] }
const props = defineProps<Props>()

const HOW = [
  { value: 'agent' as const, label: 'With an AI agent' },
  { value: 'hand' as const, label: 'By hand' }
]
const how = ref<'agent' | 'hand'>('agent')

const isOpen = ref(false)
const saved = ref<PluginFile | null>(null)
const api = usePluginsApi()
const { listing, plugins, state, load } = usePlugins({
  every: 2000,
  isActive: () => isOpen.value && !saved.value
})
const dialog = ref<InstanceType<typeof AppDialog> | null>(null)

const firstName = suggestName(props.request.path)
const name = ref(firstName)
const source = ref(starterPlugin(props.request))

// The agent's file is the one that takes this request, whatever its name: each
// new or changed file is tried on it once.
let judged = new Map<string, string>()
let isJudging = false
const findOurs = async () => {
  if (isJudging) return
  isJudging = true
  const mine = judged
  for (const plugin of plugins.value) {
    // One with a port reads no HTTP.
    if (plugin.listen || plugin.state !== 'ok' || mine.get(plugin.name) === plugin.modified_at)
      continue
    try {
      const { taken, error } = await api.trySaved(plugin.name, props.request.id)
      const isOurs = taken && !error
      // Somebody typing here is not thrown out, nor is a window opened again:
      // the file is found when the person is back on the agent's tab.
      const isWaiting = mine === judged && isOpen.value && !saved.value && how.value === 'agent'
      if (!isOurs || isWaiting) mine.set(plugin.name, plugin.modified_at)
      if (!isWaiting) break
      if (isOurs) {
        done(plugin)
        break
      }
    } catch {
      // Asked again with the next list.
    }
  }
  isJudging = false
}

let isNamed = false
watch([plugins, how], ([list]) => {
  if (state.value !== 'ready' || !isOpen.value) return
  if (!isNamed && name.value === firstName)
    name.value = suggestName(
      props.request.path,
      list.map((p) => p.name)
    )
  isNamed = true
  if (how.value === 'agent' && !saved.value) findOurs()
})

const said = ref<HTMLElement | null>(null)
const done = async (plugin: PluginFile) => {
  const hadFocus = dialog.value?.el?.contains(document.activeElement)
  saved.value = plugin
  await nextTick()
  if (hadFocus) said.value?.focus()
}

const open = async (event?: Event) => {
  saved.value = null
  judged = new Map()
  isOpen.value = true
  dialog.value?.open(event, '[aria-pressed="true"]')
  await load()
}
const close = () => dialog.value?.close()
// Loaded by the first press, so it opens itself.
onMounted(() => open())
defineExpose({ open })

const sentence = computed(() =>
  askForCard({
    eventId: props.request.id,
    method: props.request.method,
    path: props.request.path,
    name: name.value
  })
)
const isOff = computed(() => state.value === 'unsupported' || listing.value?.enabled === false)
const isEditorShown = computed(
  () => how.value === 'hand' && !saved.value && !isOff.value && state.value !== 'error'
)
</script>

<template>
  <AppDialog
    ref="dialog"
    title="Make a card of this request"
    :width="isEditorShown ? 'xl' : 'lg'"
    data-test="plugin-make-dialog"
    @closed="isOpen = false"
  >
    <template v-if="saved">
      <div
        ref="said"
        class="plugin-make__done"
        tabindex="-1"
        role="status"
        data-test="plugin-saved"
      >
        <EventNote icon="check">
          <b>The plugin «{{ saved.name }}» is saved and works.</b>
          The next request it takes comes as a card. This one stays as it is.
        </EventNote>
        <EventNote
          v-if="request.isMarked"
          tone="warn"
        >
          This request names its type itself (<code>http-dump</code>), and plugins are not asked
          about such requests. Send it to Buggregator without that name.
        </EventNote>
        <PluginKeepNote :listing="listing" />
      </div>
    </template>
    <StatusPanel
      v-else-if="isOff"
      compact
      title="Plugins are off"
      text="Buggregator was started with PLUGINS_ENABLED=false. Start it without that setting to make cards."
    />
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
      <SegmentedControl
        v-model="how"
        :options="HOW"
        label="How"
        class="plugin-make__how"
        test-prefix="plugin-how-"
      />
      <PluginAgent
        v-if="how === 'agent'"
        :sentence="sentence"
      >
        Your agent reads this request, writes the plugin, tries it and shows you the card.
      </PluginAgent>
      <template v-else>
        <p class="plugin-make__lead">
          This is a small working plugin for your request. Change what you like: the card follows.
        </p>
        <PluginEditor
          v-model:name="name"
          v-model:source="source"
          :samples="samples"
          @saved="done"
        />
      </template>
    </template>

    <template
      v-if="saved"
      #footer
    >
      <AppButton
        size="form"
        @click="close"
      >
        Close
      </AppButton>
      <AppButton
        size="form"
        variant="primary"
        :to="pluginLink(saved.name)"
        data-test="plugin-open-saved"
      >
        Open the plugin
      </AppButton>
    </template>
  </AppDialog>
</template>

<style lang="scss" scoped>
.plugin-make__how {
  align-self: flex-start;
}

.plugin-make__lead {
  font-size: 13px;
}

.plugin-make__done {
  display: grid;
  gap: 8px;

  &:focus {
    outline: none;
  }
}
</style>
