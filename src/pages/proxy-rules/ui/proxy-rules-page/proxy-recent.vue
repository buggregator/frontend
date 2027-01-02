<script lang="ts" setup>
import { computed } from 'vue'
import { RULE_ACTION_TEXT, ruledRequests } from '@/entities/http-dump'
import { browserUnixClock } from '@/shared/lib/formats/browser-time'
import type { FeedAnswer } from '@/shared/stores'
import type { ServerEvent } from '@/shared/types'
import { SkeletonLoader, StatusPanel } from '@/shared/ui'

// The latest captured requests a rule acted on.
type Props = {
  events: ServerEvent<unknown>[]
  // Of the server, about the captured requests.
  answer: FeedAnswer
  error?: string
}
const props = withDefaults(defineProps<Props>(), { error: '' })
const emit = defineEmits<{ retry: [] }>()

const LIMIT = 20

const timeOf = (e: ServerEvent<unknown>) =>
  browserUnixClock(e.timestamp)

const requests = computed(() => ruledRequests(props.events))
const rows = computed(() =>
  requests.value.slice(0, LIMIT).map((e) => {
    const { proxy_rule: rule, request, response, host } = e.payload
    return {
      uuid: e.uuid,
      did:
        rule?.action === 'respond'
          ? (response?.status_code ?? 'answered')
          : (RULE_ACTION_TEXT[rule!.action] ?? rule!.action),
      what: `${request?.method ?? ''} ${host ?? ''}${request?.uri ?? ''}`,
      note: `${rule?.rule_name || 'no name'} · ${timeOf(e)}`
    }
  })
)
</script>

<template>
  <div class="rules-page__card">
    <div class="rules-page__ph">
      <h2>
        Calls a rule touched
        <span
          v-if="requests.length || answer === 'ready'"
          class="rules-page__count"
        >{{
          requests.length
        }}</span>
      </h2>
    </div>
    <ul
      v-if="rows.length"
      class="rules-page__recent"
      data-test="proxy-recent"
    >
      <li
        v-for="row in rows"
        :key="row.uuid"
      >
        <RouterLink
          :to="`/http-dump/${row.uuid}`"
          class="rules-page__recent-link"
        >
          <span class="proxy-recent__did">{{ row.did }}</span>
          <span class="rules-page__recent-what">{{ row.what }}</span>
          <span class="rules-page__muted">{{ row.note }}</span>
        </RouterLink>
      </li>
    </ul>
    <SkeletonLoader
      v-else-if="answer === 'loading'"
      variant="card"
      :rows="6"
      aria-label="Loading requests"
    />
    <StatusPanel
      v-else-if="answer === 'error'"
      tone="error"
      compact
      title="Could not load the requests"
      :text="error"
      action-label="Try again"
      @action="emit('retry')"
    />
    <StatusPanel
      v-else
      compact
      title="No requests yet"
      text="A request a rule answered, delayed or broke shows up here and among the HTTP dumps."
    />
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.proxy-recent__did {
  min-width: 72px;
  color: var(--text-2);
  font-weight: 500;
  white-space: nowrap;
}
</style>
