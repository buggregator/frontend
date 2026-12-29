<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { EventCardMapper } from '@/widgets/ui'
import {
  aboutParts,
  PluginAbout,
  isPortPlugin,
  pluginUse,
  PluginEditDialog,
  PluginMark,
  PluginPublishNote,
  portLine,
  takesLines,
  withoutPlugin,
  usePluginsApi,
  type PluginFile,
  type PluginFileText,
  type PluginPayload,
  type PluginSample
} from '@/entities/plugin'
import { formatDate, fromNow } from '@/shared/lib/formats/date-time'
import { previewText } from '@/shared/lib/formats/preview-text'
import { askToChange, askToFix, askToFixMessage, askToRepair } from '@/shared/lib/plugin-words'
import type { ServerEvent } from '@/shared/types'
import { AppButton, CodeSnippet, EventNote, KeyValues, SectionCard } from '@/shared/ui'
import { SwitchField } from '@/shared/ui/fields'
import PluginTrouble from './plugin-trouble.vue'
import PluginVersions from './plugin-versions.vue'

// One plugin: whether it works and why not, what it takes, its last card and
// its text. The parent gives a `key` per name.
type Props = {
  plugin: PluginFile
  dir: string
  // Its own cards, the newest first.
  cards: ServerEvent<unknown>[]
  // The server runs in a container: a port has to be published.
  container?: boolean
  // A message to open «Edit» on.
  tryOn?: string
}
const props = defineProps<Props>()
const emit = defineEmits<{ toggle: [isOn: boolean]; remove: []; changed: []; tried: [] }>()

const api = usePluginsApi()
const file = ref<PluginFileText | null>(null)
const textError = ref('')
let loads = 0
const loadText = async () => {
  const mine = ++loads
  try {
    const next = await api.get(props.plugin.name)
    if (mine !== loads) return
    file.value = next
    textError.value = ''
  } catch (e) {
    if (mine === loads) textError.value = e instanceof Error ? e.message : 'The text did not load'
  }
}
watch(() => props.plugin.modified_at, loadText, { immediate: true })

const isOn = computed(() => props.plugin.state !== 'off')
const hasTrouble = computed(() => isOn.value && (!!props.plugin.error || !!props.plugin.last_error))
const hasPort = computed(() => isPortPlugin(props.plugin, file.value?.source))
const takes = computed(() => {
  const { listen } = props.plugin
  // A plugin may have a port and take requests too.
  const requests =
    props.plugin.takes || !hasPort.value
      ? [{ label: 'Takes requests', value: takesLines(props.plugin).join('\n') || '—' }]
      : []
  if (!listen) return requests
  return [
    { label: 'Listens on port', value: portLine(props.plugin) },
    { label: 'Connected now', value: listen.connections },
    ...(listen.refused
      ? [{ label: 'Turned away', value: `${listen.refused}, over 64 connections at once` }]
      : []),
    ...requests
  ]
})
const about = computed(() => [
  ...takes.value,
  { label: 'Cards made', value: props.plugin.taken },
  { label: 'Failed', value: props.plugin.failed },
  {
    label: 'Last card',
    value: props.plugin.last_taken_at ? fromNow(props.plugin.last_taken_at) : 'none yet'
  },
  { label: 'Saved', value: formatDate(props.plugin.modified_at) },
  {
    label: 'File',
    value: `${props.dir.replace(/[\\/]$/, '')}/${props.plugin.name}.lua${isOn.value ? '' : '.off'}`
  }
])

// How to send, from the text of the file: before the first card it is the next
// thing to do and stands above the facts, after it below the last card.
const heading = ref<HTMLElement | null>(null)
defineExpose({ focus: () => heading.value?.focus() })
const isNew = computed(() => !props.plugin.taken && !props.cards.length)
const howTo = computed(() => {
  const source = file.value?.source ?? ''
  const isSaid = aboutParts(source).some(({ type }) => type === 'command')
  return isOn.value && (isSaid || (isNew.value && !!props.plugin.takes)) ? source : ''
})

// ---- edit -----------------------------------------------------------------
// Taken when «Edit» opens: new messages must not change what a person tries on.
const samples = ref<PluginSample[]>([])
// The one «Edit» opens on; a new object each time it is asked for.
const start = ref<{ id: string } | null>(null)
const samplesNow = (asked: string): PluginSample[] => {
  const failed = props.plugin.last_error?.event
  // A failed message of a port is a card too: it stands here once.
  // Messages of a port come in bursts: they are told apart by their titles.
  const titles = new Set<string>()
  const others = props.cards
    .map((e) => {
      const time = formatDate(e.timestamp * 1000, 'HH:mm:ss')
      const title = previewText((e.payload as PluginPayload).title, 24)
      return { id: String(e.uuid), label: (hasPort.value && title) || time }
    })
    .filter(({ label }) => !hasPort.value || (!titles.has(label) && titles.add(label)))
  const first = [
    ...(asked && asked !== failed ? [{ id: asked, label: 'The one you came from' }] : []),
    ...(failed ? [{ id: failed, label: 'The one it failed on' }] : [])
  ]
  return [...first, ...others.filter(({ id }) => !first.some((f) => f.id === id)).slice(0, 4)]
}
const sentence = computed(() => {
  if (!hasPort.value) return ''
  const { name, state, error, last_error: failed } = props.plugin
  if (state !== 'error' && failed) {
    const ask = failed.via === 'http' ? askToFix : askToFixMessage
    return ask({ plugin: name, message: failed.message, eventId: failed.event })
  }
  return error && !props.plugin.listen
    ? askToRepair({ plugin: name, message: error })
    : askToChange(name, samples.value[0]?.id)
})
const editButton = ref<InstanceType<typeof AppButton> | null>(null)
const dialog = ref<{ open: (event?: Event) => void } | null>(null)
const isEditing = ref(false)
const edit = (on = '') => {
  samples.value = samplesNow(on)
  start.value = on ? { id: on } : null
  editButton.value?.focus()
  if (isEditing.value) dialog.value?.open()
  isEditing.value = true
}

watch(
  [() => props.tryOn, file],
  ([event]) => {
    if (!event || !file.value) return
    edit(event)
    emit('tried')
  },
  // «Edit» takes the focus back when the window closes, so it must be enabled.
  { immediate: true, flush: 'post' }
)

const changed = () => {
  loadText()
  emit('changed')
}
</script>

<template>
  <article class="plugin-detail">
    <header class="plugin-detail__head">
      <h2
        ref="heading"
        tabindex="-1"
      >
        {{ plugin.name }}
      </h2>
      <PluginMark :plugin="plugin" />
      <div class="plugin-detail__actions">
        <SwitchField
          label="Enabled"
          :model-value="isOn"
          data-test="plugin-switch"
          @update:model-value="emit('toggle', $event)"
        />
        <AppButton
          ref="editButton"
          icon="edit"
          :disabled="!file"
          data-test="plugin-edit"
          @click="edit()"
        >
          Edit
        </AppButton>
        <AppButton
          icon="trash-bin"
          variant="danger"
          data-test="plugin-delete"
          @click="emit('remove')"
        >
          Delete
        </AppButton>
      </div>
    </header>

    <PluginTrouble
      v-if="hasTrouble"
      :plugin="plugin"
      :source="file?.modified_at === plugin.modified_at ? file.source : ''"
      @fix="edit(plugin.last_error?.event)"
    />
    <EventNote v-else-if="!isOn">
      Turned off. {{ withoutPlugin(plugin, hasPort) }}
    </EventNote>
    <PluginPublishNote
      v-if="container && isOn && plugin.listen"
      :port="plugin.listen.port"
    />
    <EventNote
      v-if="plugin.warnings?.length"
      tone="warn"
    >
      {{ plugin.warnings.join('. ') }}
    </EventNote>

    <SectionCard
      v-if="howTo && isNew"
      title="What to do next"
      data-test="plugin-next"
    >
      <PluginAbout
        :source="howTo"
        :http="!!plugin.takes"
        :path="plugin.takes?.path"
      />
    </SectionCard>

    <SectionCard
      title="About"
      flush
    >
      <KeyValues :rows="about">
        <template #value="{ row }">
          <span class="plugin-detail__value">{{ row.value }}</span>
        </template>
      </KeyValues>
    </SectionCard>
    <p class="plugin-detail__hint">
      Counted since Buggregator started.
    </p>

    <section v-if="cards.length">
      <h3 class="plugin-detail__title">
        Last card
      </h3>
      <EventCardMapper :event="cards[0]" />
    </section>
    <p
      v-else-if="plugin.taken"
      class="plugin-detail__hint"
    >
      {{ pluginUse(plugin) }}. None of them is stored any more.
    </p>

    <SectionCard
      v-if="howTo && !isNew"
      title="How to send"
      data-test="plugin-how-to"
    >
      <PluginAbout
        :source="howTo"
        :http="!!plugin.takes"
        :path="plugin.takes?.path"
      />
    </SectionCard>

    <CodeSnippet
      v-if="file"
      :title="`${plugin.name}.lua`"
      :code="file.source"
      language="lua"
      max-height="420px"
      data-test="plugin-text"
    />
    <EventNote
      v-else-if="textError"
      tone="err"
    >
      <b>Could not load the text.</b> {{ textError }}
    </EventNote>

    <PluginVersions
      v-if="file?.versions?.length"
      :name="plugin.name"
      :versions="file.versions"
      @restored="changed"
    />

    <PluginEditDialog
      v-if="file && isEditing"
      ref="dialog"
      :name="plugin.name"
      :source="file.source"
      :samples="samples"
      :start="start"
      :port="hasPort"
      :sentence="sentence"
      @saved="changed"
    />
  </article>
</template>

<style lang="scss" scoped>
.plugin-detail {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 12px;
  max-width: 900px;
}

.plugin-detail__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;

  h2 {
    font-size: 17px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
}

.plugin-detail__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.plugin-detail__title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
}

.plugin-detail__value {
  white-space: pre-line;
}

.plugin-detail__hint {
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
