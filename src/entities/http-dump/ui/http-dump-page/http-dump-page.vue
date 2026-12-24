<script lang="ts" setup>
import moment from 'moment'
import { computed, defineAsyncComponent, onMounted, toRef } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { AppButton, CopyButton, EventTag, EventView } from '@/shared/ui'
import { loadProxyRulesOn, proxyRulesOn, ruleFromDump, statusTone, useHttpDumpEvent } from '../../lib'
import type { HttpDump } from '../../types'
import { useHttpSections } from './use-http-sections'

// Their own chunks: the feed does not need the form and the menu.
const HttpReplay = defineAsyncComponent(() => import('../http-replay/http-replay.vue'))
const HttpSave = defineAsyncComponent(() => import('../http-save/http-save.vue'))

type Props = {
  event: NormalizedEvent<HttpDump>
  useUrlFragment?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  useUrlFragment: true
})

const { sections } = useHttpSections(() => props.event)
const {
  isProxy,
  method,
  uri,
  fullUrl,
  mock,
  replayedFrom,
  statusCode,
  hasResponse,
  durationMs,
  contentType,
  responseContentType,
  bodySize,
  responseBodySize,
  curlCommand,
  copyCut
} = useHttpDumpEvent(toRef(props, 'event'))

// Says whether the server can replay, export and hold rules.
onMounted(() => {
  loadProxyRulesOn()
})

const facts = computed(() =>
  [
    durationMs.value == null ? '' : `${durationMs.value} ms`,
    // An answer without a type or a body borrows neither from the request.
    ...(hasResponse.value
      ? [responseContentType.value, responseBodySize.value]
      : [contentType.value, bodySize.value])
  ].filter(Boolean)
)
const time = computed(() => moment(props.event.date).format('DD.MM.YYYY HH:mm:ss'))
</script>

<template>
  <EventView
    :type="event.type"
    :title="`${method} ${uri}`"
    :sections="sections"
    :url-fragment="useUrlFragment"
    tabs-label="HTTP request"
  >
    <template #title>
      <span class="http-title"><span class="http-title__method">{{ method }}</span> {{ uri }}</span>
    </template>

    <template #facts>
      <EventTag
        v-if="statusCode"
        :tone="statusTone(statusCode)"
        data-test="http-status"
      >
        {{ statusCode }}
      </EventTag>
      <EventTag
        v-if="isProxy || mock"
        tone="info"
      >
        {{ isProxy ? 'proxy' : 'mock' }}
      </EventTag>
      <EventTag
        v-for="fact in facts"
        :key="fact!"
      >
        {{ fact }}
      </EventTag>
      <time class="http-time">{{ time }}</time>
      <RouterLink
        v-if="replayedFrom"
        :to="`/http-dump/${replayedFrom}`"
        class="http-origin"
        data-test="http-replayed-from"
      >
        Replay of an earlier request
      </RouterLink>
    </template>

    <template #actions>
      <!-- Came with the proxy rules: an older server has neither. -->
      <HttpReplay
        v-if="proxyRulesOn !== null"
        :key="String(event.id)"
        :event-id="String(event.id)"
        :payload="event.payload"
      />
      <CopyButton
        :text="curlCommand"
        label="Copy cURL"
        icon="terminal"
        :hint="copyCut ?? ''"
      />
      <CopyButton
        :text="fullUrl"
        label="Copy URL"
        icon="link"
      />
      <template v-if="proxyRulesOn !== null">
        <HttpSave :event-id="String(event.id)" />
        <AppButton
          v-if="isProxy"
          :to="ruleFromDump(event.payload)"
          variant="quiet"
          icon="filter"
          data-test="http-make-rule"
        >
          Make a rule
        </AppButton>
      </template>
    </template>
  </EventView>
</template>

<style lang="scss" scoped>
.http-title {
  @apply font-mono;

  font-size: 19px;
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: 0;
}

.http-title__method {
  color: var(--info);
}

.http-time {
  color: var(--text-3);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}

.http-origin {
  color: var(--link);
  font-size: 12.5px;

  &:hover {
    text-decoration: underline;
  }
}
</style>
