<script lang="ts" setup>
import { useNow } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue'
import { useKindCounts } from '@/entities/sentry/lib'
import { useServerUpdateStore } from '@/entities/server-update/lib'
import { useXdebugEnabled } from '@/entities/xdebug/lib'
import { useEvents } from '@/shared/lib/use-events'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useEventsStore, useSettingsStore } from '@/shared/stores'
import { useConnectionStore } from '@/shared/stores/connections'
import { EventTypes, RouteName } from '@/shared/types'
import { AppButton, BugPattern } from '@/shared/ui'
import { ConnectAgent, useSetupValues } from '../setup-guide'
import ChannelCard from './channel-card.vue'
import { buildChannelGroups, type Channel } from './channels'
import FirstAddress from './first-address.vue'
import { sendTestEvent } from './test-event'

// The home page while the project has no events: one ready line for an app and
// a test event (design #12459). Every way into this server is a card in the
// list of all setup guides, counts filling in live (#6012).
// It stays while the person is on it after the first event; `open-list`
// asks the page for the usual list.
const emit = defineEmits<{ 'open-list': [] }>()

// No page header here, so the header's update pill sits above the title
// (#5802): an empty project is where a fresh install updates. Loaded only
// while an update runs, as in the header.
const updateStore = useServerUpdateStore()
const UpdatePill = defineAsyncComponent(() => import('../update-progress').then((m) => m.UpdatePill))

const { availableEvents, hiddenMenuItems, apiVersion } = storeToRefs(useSettingsStore())
const { setupProject, isAllProjects } = storeToRefs(useEventsStore())
const { isConnectedWS } = storeToRefs(useConnectionStore())
const { getItemsCount } = useEvents()
const xdebugEnabled = useXdebugEnabled()
const { resolved, values } = useSetupValues()

const groups = computed(() =>
  buildChannelGroups({
    availableEvents: availableEvents.value,
    hidden: hiddenMenuItems.value,
    xdebugEnabled: xdebugEnabled.value,
    off: resolved.value.off,
    values: values.value,
    connected: isConnectedWS.value
  })
)
const channels = computed(() => groups.value.flatMap((g) => g.channels))
const listening = computed(() => channels.value.filter((c) => c.state === 'listening').length)

// Traces and Sentry/OTel logs come without a feed event (#9237): Home counts
// them too, so «Nothing has arrived» is not said while they are there.
const { stored: storedCounts } = useKindCounts(() =>
  availableEvents.value.includes(EventTypes.Sentry)
)
const stored = computed(() => storedCounts.value ?? { traces: 0, logs: 0 })
const storedTotal = computed(() => stored.value.traces + stored.value.logs)

const countOf = (c: Channel) => {
  if (!c.eventType) return null
  const n = getItemsCount.value(c.eventType)
  return c.eventType === EventTypes.Sentry ? n + storedTotal.value : n
}
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
// «2 events, 4 traces, 1 log» on the Sentry card; null: the usual «N events».
const partsOf = (c: Channel) => {
  if (c.eventType !== EventTypes.Sentry || storedTotal.value === 0) return null
  const events = getItemsCount.value(EventTypes.Sentry)
  return [
    events > 0 ? plural(events, 'event') : '',
    stored.value.traces > 0 ? plural(stored.value.traces, 'trace') : '',
    stored.value.logs > 0 ? plural(stored.value.logs, 'log') : ''
  ]
    .filter(Boolean)
    .join(', ')
}
const storedText = computed(() =>
  [
    stored.value.traces > 0 ? plural(stored.value.traces, 'trace') : '',
    stored.value.logs > 0 ? plural(stored.value.logs, 'log') : ''
  ]
    .filter(Boolean)
    .join(' and ')
)
const total = computed(() => getItemsCount.value())

// «just now» for a minute after a channel's count grew; one polite line for
// screen readers instead of live cards.
const RECENT_MS = 60_000
const lastArrival = ref<Record<string, number>>({})
const liveNote = ref('')
const now = useNow({ interval: 15_000 })
watch(
  () => channels.value.map((c) => [c.id, countOf(c)] as const),
  (next, prev) => {
    const before = new Map(prev ?? [])
    for (const [id, n] of next) {
      const was = before.get(id) ?? 0
      if (n !== null && was !== null && n > was) {
        lastArrival.value = { ...lastArrival.value, [id]: Date.now() }
        const title = channels.value.find((c) => c.id === id)?.title ?? id
        const added = n - was
        liveNote.value = `${added} new ${title} ${added === 1 ? 'event' : 'events'}`
      }
    }
  }
)
const isRecent = (c: Channel) => now.value.getTime() - (lastArrival.value[c.id] ?? 0) < RECENT_MS

const projectName = computed(() => setupProject.value?.name ?? 'Default')
const projectKey = computed(() => setupProject.value?.key ?? 'default')
// What arrived is counted over every project then; the samples still name one.
const arrivedIn = computed(() => (isAllProjects.value ? 'all projects' : projectName.value))
const heading = computed(() => {
  if (!isConnectedWS.value) return 'Waiting for the server'
  return total.value > 0 ? 'Events are coming in' : 'Waiting for the first event'
})

const isAllShown = ref(false)
const isSending = ref(false)
const sendTest = async () => {
  isSending.value = true
  // The event itself comes back over the socket and fills in the count.
  if (!(await sendTestEvent(projectKey.value))) showToast('Could not send the test event', 4000)
  isSending.value = false
}
// The button goes when the event comes: the focus goes on to what took its place.
const root = ref<HTMLElement | null>(null)
watch(total, async (now, before) => {
  const button = root.value?.querySelector('[data-test="channel-panel-test-event"]')
  if (before > 0 || now === 0 || !button || button !== document.activeElement) return
  await nextTick()
  root.value?.querySelector<HTMLElement>('[data-test="channel-panel-open-list"]')?.focus()
})
const eventsWord = (n: number) => `${n} ${n === 1 ? 'event' : 'events'}`
</script>

<template>
  <section
    ref="root"
    class="channel-panel"
    aria-labelledby="channel-panel-title"
    data-test="channel-panel"
  >
    <BugPattern class="channel-panel__art" />

    <div class="channel-panel__start">
      <span
        v-if="updateStore.isActive"
        class="channel-panel__update"
      >
        <UpdatePill />
      </span>

      <h1
        id="channel-panel-title"
        class="channel-panel__title"
      >
        {{ heading }}
      </h1>

      <p
        v-if="total === 0 && storedTotal === 0"
        class="channel-panel__lead"
      >
        <template v-if="isConnectedWS">
          Buggregator is running. Point your app at it, and the event shows up here by itself.
        </template>
        <template v-else>
          This page tries to connect again by itself. Your app can be set up meanwhile.
        </template>
      </p>
      <p
        v-else-if="total === 0"
        class="channel-panel__lead"
        data-test="channel-panel-stored"
      >
        No events in the feed yet, but {{ storedText }} arrived in {{ arrivedIn }}.
      </p>
      <p
        v-else
        class="channel-panel__lead"
      >
        {{ eventsWord(total) }}{{ storedTotal > 0 ? ` and ${storedText}` : '' }} so far.
      </p>

      <FirstAddress :values="values" />

      <p
        class="channel-panel__status"
        :class="{ 'channel-panel__status--offline': !isConnectedWS }"
        role="status"
        :data-test="isConnectedWS ? undefined : 'channel-panel-offline'"
      >
        <span
          class="channel-panel__status-dot"
          aria-hidden="true"
        />
        <template v-if="isConnectedWS">
          This server listens on {{ values.host }}:{{ values.http_port }}, project {{ projectName }}
          <span class="channel-panel__mono">({{ projectKey }})</span>
        </template>
        <template v-else>
          Not connected, trying again…
        </template>
      </p>

      <div class="channel-panel__actions">
        <AppButton
          v-if="total > 0"
          variant="primary"
          size="lg"
          data-test="channel-panel-open-list"
          @click="emit('open-list')"
        >
          Open all events ({{ total }})
        </AppButton>
        <AppButton
          v-else
          variant="primary"
          size="lg"
          icon="play"
          :busy="isSending"
          :disabled="!isConnectedWS"
          data-test="channel-panel-test-event"
          @click="sendTest"
        >
          Send a test event
        </AppButton>
        <AppButton
          v-if="stored.traces > 0"
          size="lg"
          :to="{ name: RouteName.SentryTraces }"
          data-test="channel-panel-open-traces"
        >
          Open traces
        </AppButton>
        <AppButton
          v-if="stored.logs > 0"
          size="lg"
          :to="{ name: RouteName.SentryLogs }"
          data-test="channel-panel-open-logs"
        >
          Open logs
        </AppButton>
        <AppButton
          size="lg"
          icon="book"
          :aria-expanded="isAllShown"
          aria-controls="channel-panel-all"
          data-test="channel-panel-all"
          @click="isAllShown = !isAllShown"
        >
          All setup guides
        </AppButton>
      </div>
    </div>

    <p
      class="sr-only"
      aria-live="polite"
      data-test="channel-panel-news"
    >
      {{ liveNote }}
    </p>

    <div
      v-show="isAllShown"
      id="channel-panel-all"
    >
      <h2 class="channel-panel__all-title">
        Listening on {{ listening }} {{ listening === 1 ? 'channel' : 'channels' }}
      </h2>
      <div
        v-for="group in groups"
        :key="group.id"
        class="channel-panel__group"
      >
        <h3 class="channel-panel__group-title">
          {{ group.title }}
        </h3>
        <div class="channel-panel__grid">
          <ChannelCard
            v-for="channel in group.channels"
            :key="channel.id"
            :channel="channel"
            :count="countOf(channel)"
            :parts="partsOf(channel)"
            :recent="isRecent(channel)"
          />
        </div>
      </div>
    </div>

    <!-- After the app's own first step and the list its button opens. -->
    <ConnectAgent
      title-tag="h2"
      class="channel-panel__agent"
    />

    <nav
      class="channel-panel__foot"
      aria-label="Links"
    >
      <a
        href="https://docs.buggregator.dev"
        target="_blank"
        rel="noopener"
      >Documentation</a>
      <a
        href="https://github.com/buggregator"
        target="_blank"
        rel="noopener"
      >GitHub</a>
      <a
        href="https://discord.gg/vDsCD3EKUB"
        target="_blank"
        rel="noopener"
      >Discord</a>
      <span
        v-if="apiVersion"
        class="channel-panel__version channel-panel__mono"
      >v{{ apiVersion }}</span>
    </nav>
  </section>
</template>

<style lang="scss" scoped>
.channel-panel {
  position: relative;
  // The pattern ends where the page does.
  isolation: isolate;
  min-height: 100%;
  overflow: hidden;
  padding: 48px clamp(16px, 4%, 48px) 40px;

  > * {
    position: relative;
    max-width: 1040px;
  }

  @media (max-width: 639px) {
    padding-top: 24px;
  }
}

// One screen tall however long the list of guides below is.
.channel-panel__art.channel-panel__art {
  position: absolute;
  z-index: -1;
  max-width: none;
  height: 100dvh;

  // A phone has no free side for it.
  @media (max-width: 899px) {
    display: none;
  }
}

.channel-panel__start {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  max-width: 620px;
}

.channel-panel__mono {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-variant-ligatures: none;
  @apply text-xs;
}

.channel-panel__title {
  color: var(--text);
  font-size: 26px;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.03em;
}

.channel-panel__lead {
  color: var(--text-2);
  font-size: 14px;
  line-height: 1.5;
}

.channel-panel__status {
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.5;
}

.channel-panel__status-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
  background: var(--ok);

  .channel-panel__status--offline & {
    background: var(--warn);
  }
}

.channel-panel__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.channel-panel__all-title {
  margin-top: 40px;
  color: var(--text);
  font-size: 15px;
  font-weight: 600;
}

.channel-panel__group {
  @apply mt-7;

  @media (max-width: 639px) {
    @apply mt-5;
  }
}

.channel-panel__group-title {
  @apply mb-2.5 text-xs leading-4 font-medium text-gray-600 dark:text-gray-400;
}

.channel-panel__grid {
  @apply grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3;
}

// As wide as the first step above it.
.channel-panel__agent.channel-panel__agent {
  max-width: 620px;
}

.channel-panel__foot {
  @apply mt-10 pt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-gray-200 dark:border-gray-700;
  @apply text-[13px] text-gray-600 dark:text-gray-400;

  a {
    // Phone: 44 px tap targets.
    @media (max-width: 639px) {
      @apply inline-flex items-center min-h-11;
    }

    @apply hover:text-gray-900 dark:hover:text-gray-100 underline-offset-2 hover:underline;
    @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400 rounded;
  }
}

.channel-panel__version {
  @apply ml-auto;
}
</style>
