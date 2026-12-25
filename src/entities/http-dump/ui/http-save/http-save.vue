<script lang="ts" setup>
import { ref } from 'vue'
import { lazyWindow } from '@/shared/lib/lazy-window'
import { AppButton } from '@/shared/ui'
import type { CardMenuItem } from '@/shared/ui/preview-card'
import { exportDump, type ExportFormat } from '../../lib/export/export-dump'

const CardMenu = lazyWindow(() =>
  import('@/shared/ui/preview-card/card-menu.vue').then((m) => m.default)
)

// The captured request as a file other tools open.
const props = defineProps<{ eventId: string }>()

const FORMATS: CardMenuItem[] = [
  { id: 'http', label: '.http file, for JetBrains IDEs and VS Code', icon: 'file-code' },
  { id: 'har', label: 'HAR, for browser tools, Postman, Insomnia', icon: 'file-code' }
]

const anchor = ref<HTMLElement | null>(null)
const busy = ref(false)
const error = ref('')

const toggle = (event: MouseEvent) => {
  anchor.value = anchor.value ? null : (event.currentTarget as HTMLElement)
}

const save = async (format: string) => {
  busy.value = true
  error.value = ''
  try {
    await exportDump(props.eventId, format as ExportFormat)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Export failed'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AppButton
    icon="download"
    :busy="busy"
    aria-haspopup="menu"
    :aria-expanded="!!anchor"
    data-test="http-save"
    @click="toggle"
  >
    Save
  </AppButton>
  <CardMenu
    v-if="anchor"
    :anchor="anchor"
    :items="FORMATS"
    label="Save the request"
    @pick="save"
    @close="anchor = null"
  />
  <span
    v-if="error"
    class="http-save__error"
    role="alert"
  >{{ error }}</span>
</template>

<style lang="scss" scoped>
.http-save__error {
  color: var(--err);
  font-size: 12.5px;
}
</style>
