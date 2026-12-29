<script lang="ts" setup>
import { ref } from 'vue'
import { usePluginsApi, type PluginVersion } from '@/entities/plugin'
import { formatDate } from '@/shared/lib/formats/date-time'
import { AppButton, CodeSnippet, SectionCard } from '@/shared/ui'

// What the file held before a save: look at a text, take it back.
const props = defineProps<{ name: string; versions: PluginVersion[] }>()
const emit = defineEmits<{ restored: [] }>()

const api = usePluginsApi()
const open = ref<{ id: string; source: string } | null>(null)
const error = ref('')
const isBusy = ref(false)

const run = async (what: () => Promise<unknown>) => {
  if (isBusy.value) return
  isBusy.value = true
  error.value = ''
  try {
    await what()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'It did not work'
  } finally {
    isBusy.value = false
  }
}
const toggle = (id: string) => {
  if (open.value?.id === id) {
    open.value = null
    return
  }
  return run(async () => {
    open.value = { id, source: (await api.get(props.name, id)).source }
  })
}
const restore = () =>
  run(async () => {
    if (!open.value) return
    await api.save(props.name, open.value.source, true)
    open.value = null
    emit('restored')
  })
</script>

<template>
  <SectionCard
    title="Earlier versions"
    :count="versions.length"
    flush
  >
    <p
      v-if="error"
      class="plugin-versions__error"
      role="alert"
    >
      {{ error }}
    </p>
    <ul>
      <li
        v-for="version in versions"
        :key="version.id"
        class="plugin-versions__item"
      >
        <div class="plugin-versions__row">
          <time :datetime="version.at">{{ formatDate(version.at) }}</time>
          <AppButton
            variant="quiet"
            :aria-expanded="open?.id === version.id"
            :aria-label="`Show the version of ${formatDate(version.at)}`"
            @click="toggle(version.id)"
          >
            {{ open?.id === version.id ? 'Hide' : 'Show' }}
          </AppButton>
        </div>
        <div
          v-if="open && open.id === version.id"
          class="plugin-versions__text"
        >
          <CodeSnippet
            :code="open.source"
            language="lua"
            max-height="320px"
          />
          <AppButton
            icon="undo"
            :busy="isBusy"
            data-test="plugin-restore"
            @click="restore"
          >
            Use this version
          </AppButton>
        </div>
      </li>
    </ul>
  </SectionCard>
</template>

<style lang="scss" scoped>
.plugin-versions__item + .plugin-versions__item {
  border-top: 1px solid var(--edge);
}

.plugin-versions__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 3px 14px;
  color: var(--text-2);
  font-size: 12.5px;
}

.plugin-versions__text {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  justify-items: start;
  padding: 4px 14px 12px;

  > :first-child {
    width: 100%;
  }
}

.plugin-versions__error {
  padding: 8px 14px;
  color: var(--err);
  font-size: 12.5px;
}
</style>
