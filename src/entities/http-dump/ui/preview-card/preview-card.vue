<script lang="ts" setup>
import { computed, toRef } from 'vue'
import type { NormalizedEvent } from '@/shared/types'
import { HighlightText, PreviewCard } from '@/shared/ui'
import { RULE_ACTION_TEXT, statusTone, useHttpDumpEvent } from '../../lib'
import type { HttpDump } from '../../types'

type Props = {
  event: NormalizedEvent<HttpDump>
}

const props = defineProps<Props>()

const {
  isProxy,
  method,
  uri,
  host,
  statusCode,
  queryCount,
  headerCount,
  bodySize,
  bodyCut,
  responseBodySize,
  proxyRule,
  replayedFrom
} = useHttpDumpEvent(toRef(props, 'event'))

const facts = computed(() =>
  [
    { name: 'host', value: isProxy.value ? '' : host.value || props.event.payload.host },
    {
      name: 'body',
      value: bodySize.value && `${bodySize.value}${bodyCut.value ? ', cut' : ''}`,
      hint: bodyCut.value
    },
    { name: 'answer', value: responseBodySize.value },
    { name: 'params', value: queryCount.value },
    { name: 'headers', value: headerCount.value },
    {
      name: 'rule',
      value:
        proxyRule.value && (RULE_ACTION_TEXT[proxyRule.value.action] ?? proxyRule.value.action),
      hint: proxyRule.value?.rule_name
    }
  ].filter((fact) => fact.value)
)
</script>

<template>
  <PreviewCard
    :event="event"
    :title="`${method} ${uri}`"
  >
    <template #title>
      <span class="http-card"><span class="http-card__method">{{ method }}</span>{{ ' ' }}<HighlightText :text="uri" /></span>
    </template>

    <template #facts>
      <!-- A narrow card hides the labels at its top. -->
      <b
        v-if="statusCode"
        class="http-card__status"
        :class="`http-card__status--${statusTone(statusCode)}`"
      >{{ statusCode }}</b>
      <span
        v-for="fact in facts"
        :key="fact.name"
        :title="fact.hint || undefined"
      >{{ fact.name }} <b>{{ fact.value }}</b></span>
      <span v-if="replayedFrom">replay</span>
      <span
        v-if="event.payload.plugin_error"
        :title="event.payload.plugin_error.message"
      >plugin <b>{{ event.payload.plugin_error.plugin }} failed</b></span>
    </template>
  </PreviewCard>
</template>

<style lang="scss" scoped>
.http-card {
  @apply font-mono;

  font-size: 13.5px;
  font-weight: 500;
  letter-spacing: 0;
}

.http-card__method {
  color: var(--info);
}

.http-card__status {
  display: none;

  @each $tone in err, warn, ok, info {
    &.http-card__status--#{$tone} {
      color: var(--#{$tone});
    }
  }
}

@container card (max-width: 640px) {
  .http-card__status {
    display: inline;
  }
}
</style>
