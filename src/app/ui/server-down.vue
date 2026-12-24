<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { REST_API_URL } from '@/shared/lib/io/constants'
import { StatusPanel } from '@/shared/ui'

// The app has no settings, so it cannot start. It asks the server again by
// itself and starts over as soon as there is an answer.
const props = defineProps<{ reason: string }>()

const WAIT_S = 5
const ASK_MS = 5000
const left = ref(WAIT_S)
const isAsking = ref(false)

const ask = async () => {
  if (isAsking.value) return
  isAsking.value = true
  // Back means what the start of the app needs: settings it can read. A proxy
  // or a sign-in page may answer 200 with a page of its own.
  const isBack = await fetch(`${REST_API_URL}/api/settings`, { signal: AbortSignal.timeout(ASK_MS) })
    .then(async (answer) => answer.ok && !!(await answer.json()))
    .catch(() => false)
  if (isBack) return window.location.reload()
  left.value = WAIT_S
  isAsking.value = false
}

let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  timer = setInterval(() => {
    if (isAsking.value) return
    left.value -= 1
    if (left.value <= 0) ask()
  }, 1000)
})
onBeforeUnmount(() => clearInterval(timer))

const address = computed(() => new URL(REST_API_URL).host)
</script>

<template>
  <main class="server-down">
    <StatusPanel
      tone="error"
      title="The Buggregator server does not answer"
      :text="`Is it running? This page asked ${address}. ${props.reason}`"
      action-label="Try again now"
      action-icon="refresh"
      @action="ask"
    >
      <!-- Not read out every second: the panel is an alert. -->
      <p
        class="server-down__next"
        aria-live="off"
      >
        {{ isAsking ? 'Trying again…' : `It tries again in ${left} s.` }}
      </p>
    </StatusPanel>
  </main>
</template>

<style lang="scss" scoped>
.server-down {
  display: flex;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--page);
}

.server-down__next {
  color: var(--text-2);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
</style>
