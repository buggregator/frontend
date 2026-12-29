<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { EventCardMapper } from '@/widgets/ui'
import {
  aboutParts,
  PluginAbout,
  pluginUse,
  PluginEditDialog,
  PluginMark,
  takesLines,
  usePluginsApi,
  type PluginFile,
  type PluginFileText,
  type PluginSample
} from '@/entities/plugin'
import { formatDate, fromNow } from '@/shared/lib/formats/date-time'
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
}
const props = defineProps<Props>()
const emit = defineEmits<{ toggle: [isOn: boolean]; remove: []; changed: [] }>()

const api = usePluginsApi()
const file = ref<PluginFileText | null>(null)
const textError = ref('')
let asked = 0
const loadText = async () => {
  const mine = ++asked
  try {
    const next = await api.get(props.plugin.name)
    if (mine !== asked) return
    file.value = next
    textError.value = ''
  } catch (e) {
    if (mine === asked) textError.value = e instanceof Error ? e.message : 'The text did not load'
  }
}
watch(() => props.plugin.modified_at, loadText, { immediate: true })

const isOn = computed(() => props.plugin.state !== 'off')
const hasTrouble = computed(
  () => isOn.value && (!!props.plugin.error || !!props.plugin.last_error)
)
const about = computed(() => [
  { label: 'Takes requests', value: takesLines(props.plugin).join('\n') || '—' },
  { label: 'Cards made', value: props.plugin.taken },
  { label: 'Failed', value: props.plugin.failed },
  { label: 'Last card', value: props.plugin.last_taken_at ? fromNow(props.plugin.last_taken_at) : 'none yet' },
  { label: 'Saved', value: formatDate(props.plugin.modified_at) },
  { label: 'File', value: `${props.dir.replace(/[\\/]$/, '')}/${props.plugin.name}.lua${isOn.value ? '' : '.off'}` }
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
const samples = computed<PluginSample[]>(() => {
  const failed = props.plugin.last_error?.event
  return [
    ...(failed ? [{ id: failed, label: 'The one it failed on' }] : []),
    ...props.cards.slice(0, 4).map((e) => ({ id: String(e.uuid), label: formatDate(e.timestamp * 1000, 'HH:mm:ss') }))
  ]
})
const editButton = ref<InstanceType<typeof AppButton> | null>(null)
const dialog = ref<{ open: (event?: Event) => void } | null>(null)
const isEditing = ref(false)
const edit = () => {
  editButton.value?.focus()
  if (isEditing.value) dialog.value?.open()
  isEditing.value = true
}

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
          @click="edit"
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
    />
    <EventNote v-else-if="!isOn">
      Turned off. Its requests are kept under HTTP.
    </EventNote>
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
