<script lang="ts" setup>
import { computed, reactive, watch } from 'vue'
import { copyTextToClipboard } from '@/shared/lib/clipboard'
import { formatFileSize } from '@/shared/lib/formats/format-file-size'
import { REST_API_URL } from '@/shared/lib/io'
import { useEvents } from '@/shared/lib/use-events'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { AppButton, CodeSnippet, EventNote, type IconName, IconSvg } from '@/shared/ui'
import { formatClock } from '../../lib/format'
import { buildBroadcastCurl, dataBytes, hasJsonData, isDataCut } from '../../lib/payload'
import { diffPayload, jsonShort, lostValuePaths } from '../../lib/payload-diff'
import type { BroadcastEvent, BroadcastPayload } from '../../types'
import { BroadcastChannelTag } from '../broadcast-channel-tag'
import { BroadcastProblems } from '../broadcast-problems'

// An unfolded row of the console (#6614): the data, what changed since the
// previous event of this name on this channel, the problems and the details.
type Props = {
  event: BroadcastEvent
  previous?: BroadcastEvent | null
  // The channel the two are compared on.
  channel?: string | null
}

const props = withDefaults(defineProps<Props>(), { previous: null, channel: null })

const { events } = useEvents()

// A preview keeps 2 KB of the data: the full events, when cut.
const full = reactive<Record<string, BroadcastPayload | 'loading' | 'failed'>>({})
const load = async (e: BroadcastEvent | null) => {
  if (!e || !isDataCut(e.payload) || full[e.uuid]) return
  full[e.uuid] = 'loading'
  try {
    const got = (await events.getItem(e.uuid)) as BroadcastEvent | null
    full[e.uuid] = got?.payload ?? 'failed'
  } catch {
    full[e.uuid] = 'failed'
  }
}
// Started in setup (no first render that takes the cut data for the event),
// and again for every event or previous one the row is given.
watch(
  () => [props.event, props.previous] as const,
  ([event, previous]) => {
    load(event)
    load(previous)
  },
  { immediate: true }
)

const payloadOf = (e: BroadcastEvent): BroadcastPayload => {
  const f = full[e.uuid]
  return typeof f === 'object' ? f : e.payload
}
const isLoading = computed(
  () => full[props.event.uuid] === 'loading' || (!!props.previous && full[props.previous.uuid] === 'loading')
)
const loadFailed = computed(
  () => full[props.event.uuid] === 'failed' || (!!props.previous && full[props.previous.uuid] === 'failed')
)
const payload = computed(() => payloadOf(props.event))
const isJson = computed(() => hasJsonData(payload.value))
const isCut = computed(() => isDataCut(payload.value))
// Only the whole data is copied: not the 2 KB of a preview.
const canCopy = computed(() => !isCut.value)
// The shared viewer: pretty JSON, or the data as it came.
const code = computed(() =>
  isJson.value ? JSON.stringify(payload.value.data_json, null, 2) : `${payload.value.data}${isCut.value ? '…' : ''}`
)

const previousPayload = computed(() => (props.previous ? payloadOf(props.previous) : null))
const canCompare = computed(
  () => !!previousPayload.value && isJson.value && hasJsonData(previousPayload.value) && !isCut.value && !isDataCut(previousPayload.value)
)
const changes = computed(() =>
  canCompare.value ? diffPayload(previousPayload.value?.data_json, payload.value.data_json) : []
)
const lost = computed(() => lostValuePaths(changes.value))

const name = computed(() => props.event.payload.name)

const SIGNATURE_ICON: Record<string, IconName> = { valid: 'check', invalid: 'error' }
const signature = computed(
  () =>
    ({
      valid: 'valid',
      invalid: 'does not match the configured secret',
      not_checked: 'not checked (no secret for this key in broadcast.apps)'
    })[payload.value.signature] ?? payload.value.signature
)

const upstreamText = computed(() => {
  const u = payload.value.upstream
  if (!u) return ''
  if (u.error) return `${u.url}: ${u.error}`
  return `${u.url}: ${u.status ?? '?'}, ${u.time_ms} ms`
})

const copyCurl = () =>
  copyTextToClipboard(buildBroadcastCurl(REST_API_URL || window.location.origin, payload.value)).then(() =>
    showToast('cURL copied')
  )
</script>

<template>
  <div class="bc-detail">
    <section class="bc-detail__col">
      <h4 class="bc-detail__title">
        Data <span class="bc-detail__faint">{{ formatFileSize(payload.size) }}</span>
      </h4>
      <BroadcastProblems
        class="bc-detail__problems"
        :payload="payload"
      />
      <!-- A cut preview is not copied. -->
      <CodeSnippet
        :code="code"
        :copyable="!isCut"
        max-height="420px"
        :language="isJson ? 'json' : 'plaintext'"
        data-test="bc-payload"
      />
      <p
        v-if="isCut && !isLoading"
        class="bc-detail__faint"
      >
        The first {{ formatFileSize(dataBytes(payload.data)) }} of {{ formatFileSize(payload.size) }}: the full event did not load.
      </p>
    </section>

    <section class="bc-detail__col">
      <h4 class="bc-detail__title">
        Changed since the one before
      </h4>
      <p
        v-if="previous && channel"
        class="bc-detail__faint"
      >
        vs the previous {{ name }} on {{ channel }}, {{ formatClock(previous.timestamp) }}
      </p>
      <p
        v-if="isLoading"
        class="bc-detail__note"
      >
        Loading the full events…
      </p>
      <p
        v-else-if="!previous"
        class="bc-detail__note"
        data-test="bc-first"
      >
        The first {{ name }}<template v-if="channel">
          on {{ channel }}
        </template>: nothing to compare with yet.
      </p>
      <p
        v-else-if="loadFailed"
        class="bc-detail__note"
        data-test="bc-load-failed"
      >
        Could not load the full event: only the first 2 KB are here, nothing to compare.
      </p>
      <p
        v-else-if="!canCompare"
        class="bc-detail__note"
      >
        One of the two is not JSON: compare them by eye.
      </p>
      <p
        v-else-if="!changes.length"
        class="bc-detail__note"
        data-test="bc-same"
      >
        Same data as the previous {{ name }}.
      </p>
      <template v-else>
        <ul
          class="bc-detail__changes"
          data-test="bc-changes"
        >
          <li
            v-for="c in changes"
            :key="c.path"
            :class="`bc-detail__change--${c.kind}`"
          >
            <span
              class="bc-detail__change-mark"
              aria-hidden="true"
            ><!-- eslint-disable-next-line buggregator/no-text-icons -- diff notation, as in `git diff` -->
              {{ c.kind === 'changed' ? '~' : c.kind === 'added' ? '+' : '−' }}</span>
            <span class="bc-detail__change-path">{{ c.path || '(payload)' }}</span>:
            <template v-if="c.kind === 'changed'">
              <span class="bc-detail__change-old">{{ jsonShort(c.before) }}</span> <IconSvg
                name="arrow-right"
                size="xs"
              /> <span class="sr-only">to</span> {{ jsonShort(c.after) }}
            </template>
            <template v-else-if="c.kind === 'added'">
              added {{ jsonShort(c.after) }}
            </template>
            <template v-else>
              removed, was {{ jsonShort(c.before) }}
            </template>
          </li>
        </ul>
        <EventNote
          v-if="lost.length"
          tone="warn"
          class="bc-detail__lost"
        >
          A listener that reads
          <code
            v-for="(p, i) in lost"
            :key="p"
          >e.{{ p }}<template v-if="i < lost.length - 1">, </template></code>
          gets nothing to show.
        </EventNote>
      </template>
    </section>

    <div class="bc-detail__facts">
      <dl class="bc-detail__meta">
        <div v-if="payload.channels.length > 1">
          <dt>Sent to</dt>
          <dd class="bc-detail__tags">
            <BroadcastChannelTag
              v-for="c in payload.channels"
              :key="c"
              :channel="c"
            />
          </dd>
        </div>
        <div v-if="payload.socket_id">
          <dt>Except socket</dt>
          <dd>{{ payload.socket_id }} (toOthers)</dd>
        </div>
        <div v-if="payload.batch_size">
          <dt>Batch</dt>
          <dd>one of {{ payload.batch_size }} events of one batch_events call</dd>
        </div>
        <div>
          <dt>App</dt>
          <dd>{{ payload.app_id }}{{ payload.auth_key ? `, key ${payload.auth_key}` : '' }}</dd>
        </div>
        <div>
          <dt>Signature</dt>
          <dd :class="{ 'bc-detail__bad': payload.signature === 'invalid' }">
            <IconSvg
              v-if="SIGNATURE_ICON[payload.signature]"
              class="bc-detail__icon"
              :name="SIGNATURE_ICON[payload.signature]"
              size="xs"
            /> {{ signature }}
          </dd>
        </div>
        <div v-if="payload.library">
          <dt>Sent by</dt>
          <dd>{{ payload.library }}</dd>
        </div>
        <div v-if="payload.info">
          <dt>Info</dt>
          <dd>{{ payload.info }}</dd>
        </div>
        <div v-if="payload.upstream">
          <dt>Forwarded</dt>
          <dd :class="{ 'bc-detail__bad': !!payload.upstream.error }">
            {{ upstreamText }}
          </dd>
        </div>
      </dl>
      <div class="bc-detail__actions">
        <AppButton
          icon="copy"
          :disabled="!canCopy"
          data-test="bc-copy-curl"
          @click="copyCurl"
        >
          Copy as cURL
        </AppButton>
        <AppButton
          icon="file-code"
          :href="`${REST_API_URL}/api/event/${event.uuid}`"
          target="_blank"
          rel="noopener"
        >
          JSON
        </AppButton>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.bc-detail {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px 16px;
  padding: 12px 14px 14px;
  border-top: 1px solid var(--edge);
  background: var(--page);
  color: var(--text-2);
  font-size: 12.5px;
}

.bc-detail__col {
  display: grid;
  gap: 8px;
  align-content: start;
  min-width: 0;
}

.bc-detail__title {
  color: var(--text);
  font-weight: 600;
}

.bc-detail__faint {
  color: var(--text-3);
  font-weight: 400;
}

.bc-detail__changes {
  @apply font-mono;

  color: var(--text);
  font-size: 12px;
  line-height: 1.65;
  overflow-wrap: anywhere;

  li {
    padding: 0 6px 0 22px;
    border-radius: 4px;
    text-indent: -22px;
  }
}

.bc-detail__change-mark {
  display: inline-block;
  width: 22px;
  font-weight: 700;
  text-align: center;
  text-indent: 0;
}

.bc-detail__change--changed .bc-detail__change-mark {
  color: var(--warn);
}

.bc-detail__change--added {
  background: var(--ok-bg);

  .bc-detail__change-mark {
    color: var(--ok);
  }
}

.bc-detail__change--removed {
  background: var(--err-bg);

  .bc-detail__change-mark {
    color: var(--err);
  }
}

.bc-detail__change-path {
  font-weight: 600;
}

.bc-detail__change-old {
  color: var(--text-3);
  text-decoration: line-through;
}

.bc-detail__facts {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  gap: 8px 18px;
  align-items: center;
  justify-content: space-between;
}

.bc-detail__meta {
  display: flex;
  flex: 1 1 320px;
  flex-wrap: wrap;
  gap: 4px 18px;
  min-width: 0;

  > div {
    display: flex;
    gap: 5px;
    min-width: 0;
  }

  dt {
    flex: none;
    color: var(--text-3);
  }

  dd {
    min-width: 0;
    font-weight: 500;
    overflow-wrap: anywhere;
  }
}

.bc-detail__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0 10px;
}

.bc-detail__actions {
  display: flex;
  gap: 8px;
}

.bc-detail__icon {
  display: inline-block;
  vertical-align: -1px;
}

.bc-detail__meta .bc-detail__bad {
  color: var(--err);
}

@container broadcast (max-width: 760px) {
  .bc-detail {
    grid-template-columns: minmax(0, 1fr);
    padding-inline: 12px;
  }
}
</style>
