<script lang="ts" setup>
import { computed, ref } from 'vue'
import { useEvents } from '@/shared/lib/use-events'
import { AppButton } from '@/shared/ui'
import { type RayLockStatus, lockStatusFromReply } from '../../lib/lock-status'
import type { RayContentLock, RayLockState } from '../../types'

// A `ray()->pause()`: Continue or Stop the waiting script.
// `state` comes from the server once the pause was released (this tab, another
// tab, or before a reload); until then the click's own reply sets it here.
type Props = {
  name: RayContentLock['name']
  state?: RayContentLock['state']
}

const props = defineProps<Props>()

const { rayExecution } = useEvents()

const pending = ref(false)
const failed = ref(false)
const released = ref<RayLockStatus | null>(null)

const status = computed<RayLockStatus>(() => props.state ?? released.value ?? 'active')
const disabled = computed(() => pending.value || status.value !== 'active')
// A failed click matters only while the pause still waits for one.
const showError = computed(() => failed.value && status.value === 'active')

const STATUS_TEXT: Record<RayLockStatus, string> = {
  active: 'Paused. Continue or stop the script.',
  continued: 'Continued. The script went on.',
  stopped: 'Stopped. The script was told to stop.',
  gone: 'The server no longer knows this pause (restarted, or older than a day). The script does not wait.',
}

const release = async (asked: RayLockState) => {
  pending.value = true
  failed.value = false
  try {
    const reply = asked === 'stopped'
      ? await rayExecution.stop(props.name)
      : await rayExecution.continue(props.name)
    const next = lockStatusFromReply(reply, asked)
    if (next) {
      released.value = next
    } else {
      failed.value = true
    }
  } catch {
    failed.value = true
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="ray-lock">
    <div class="ray-lock__buttons">
      <AppButton
        variant="primary"
        icon="play"
        :disabled="disabled"
        data-test="ray-lock-continue"
        @click="release('continued')"
      >
        Continue
      </AppButton>
      <AppButton
        variant="danger"
        :disabled="disabled"
        data-test="ray-lock-stop"
        @click="release('stopped')"
      >
        Stop execution
      </AppButton>
    </div>
    <p
      class="ray-lock__status"
      :class="`ray-lock__status--${showError ? 'error' : status}`"
      role="status"
    >
      {{ showError ? 'The click did not go through. Try again.' : STATUS_TEXT[status] }}
    </p>
  </div>
</template>

<style lang="scss" scoped>
.ray-lock {
  @apply mt-3;
}

.ray-lock__buttons {
  @apply flex flex-wrap items-center gap-2;
}

.ray-lock__status {
  @apply mt-2 text-xs text-gray-600 dark:text-gray-400;
}

.ray-lock__status--continued {
  @apply text-green-700 dark:text-green-400;
}

.ray-lock__status--stopped,
.ray-lock__status--error {
  @apply text-red-700 dark:text-red-400;
}

</style>
