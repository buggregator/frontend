<script lang="ts" setup>
import { ref } from 'vue'
import { IconSvg } from '@/shared/ui'
import { exportDump, type ExportFormat } from '../../lib/export/export-dump'

// The captured request as a file other tools open.
const props = defineProps<{ eventId: string }>()

const FORMATS: { id: ExportFormat; label: string; note: string }[] = [
  { id: 'http', label: '.http file', note: 'JetBrains IDEs, VS Code REST Client' },
  { id: 'har', label: 'HAR', note: 'browser dev tools, Postman, Insomnia' }
]

const busy = ref<ExportFormat | null>(null)
const error = ref('')

const save = async (format: ExportFormat) => {
  if (busy.value) return
  busy.value = format
  error.value = ''
  try {
    await exportDump(props.eventId, format)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Export failed'
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <div class="http-export">
    <p class="http-export__note">
      The files and the copies below hold the request as captured, with its tokens, cookies and
      passwords. Check them before you share.
    </p>
    <div
      v-for="f in FORMATS"
      :key="f.id"
      class="http-export__row"
    >
      <button
        type="button"
        class="rule-btn"
        :aria-busy="busy === f.id"
        :aria-label="`Download as ${f.label}`"
        :data-test="`http-export-${f.id}`"
        @click="save(f.id)"
      >
        Download {{ f.label }}
      </button>
      <span class="http-export__for">{{ f.note }}</span>
    </div>
    <p
      v-if="error"
      class="rule-field__error"
      role="alert"
    >
      <span><IconSvg
        name="alert"
        size="sm"
      /> {{ error }}</span>
    </p>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;

.http-export {
  @apply flex flex-col items-start gap-3;
}

.http-export__note {
  @apply text-xs text-amber-800 dark:text-amber-300;
}

.http-export__row {
  @apply flex flex-wrap items-center gap-3;
}

.http-export__for {
  @apply text-xs text-gray-500 dark:text-gray-400;
}
</style>
