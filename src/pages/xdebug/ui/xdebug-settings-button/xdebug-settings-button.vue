<script lang="ts" setup>
import { onClickOutside } from '@vueuse/core'
import { computed, nextTick, ref, toRef } from 'vue'
import { useXdebugRequests, useXdebugSettings, XdebugSettingsDialog } from '@/entities/xdebug'
import type { XdebugConfig, XdebugSettings } from '@/entities/xdebug/types'
import { AppButton } from '@/shared/ui'

// «Mode: Auto» in the page header, the gear alone on a phone: opens the settings
// popover. Focus goes back to the button that opened it.
const props = defineProps<{ config: XdebugConfig }>()
const emit = defineEmits<{ saved: [settings: XdebugSettings] }>()

const settings = useXdebugSettings(useXdebugRequests(), toRef(props, 'config'), (s) => emit('saved', s))

const MODE_LABEL = { proxy: 'Proxy to IDE', auto: 'Auto', standalone: 'Standalone' } as const
const modeLabel = computed(() => MODE_LABEL[props.config.mode ?? 'auto'])

const open = ref(false)
const root = ref<HTMLElement | null>(null)
let opener: HTMLElement | null = null

const show = (event: Event) => {
  opener = event.currentTarget as HTMLElement
  settings.open()
  open.value = true
}

const close = async () => {
  if (!open.value) return
  open.value = false
  await nextTick()
  opener?.focus()
}

const save = async () => {
  if (await settings.save()) close()
}

// The page's «Pause on the first line» link opens it too; focus returns there.
defineExpose({ show })

onClickOutside(root, () => {
  if (open.value) open.value = false
})
</script>

<template>
  <span
    ref="root"
    class="xdebug-setbtn"
  >
    <AppButton
      icon="settings"
      :aria-label="`Debugger settings, mode: ${modeLabel}`"
      title="How new debug sessions are driven"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @click="show"
    >
      <span class="xdebug-setbtn__mode">Mode: {{ modeLabel }}</span>
    </AppButton>
    <XdebugSettingsDialog
      v-if="open"
      v-model:mode="settings.draft.value.mode"
      v-model:pause-on-first-line="settings.draft.value.pause_on_first_line"
      :allow-eval="config.allow_eval"
      :agent-control="config.allow_control === undefined ? '' : config.allow_control ? 'on' : 'off'"
      :idle-timeout-seconds="config.idle_timeout_seconds ?? 0"
      :saving="settings.saving.value"
      :error="settings.error.value"
      :anchor="root"
      @save="save"
      @cancel="close"
    />
  </span>
</template>

<style lang="scss" scoped>
.xdebug-setbtn {
  @apply relative inline-flex items-center;
}

.xdebug-setbtn__mode {
  @media (max-width: 767px) {
    @apply hidden;
  }
}
</style>
