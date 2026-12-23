<script lang="ts" setup>
import { computed } from 'vue'
import { RULE_ACTION_TEXT, ruledRequests } from '@/entities/http-dump'
import type { ServerEvent } from '@/shared/types'
import { StatusPanel } from '@/shared/ui'

// The latest captured requests a rule acted on.
const props = defineProps<{ events: ServerEvent<unknown>[] }>()

const LIMIT = 20

const timeOf = (e: ServerEvent<unknown>) =>
  e.timestamp ? new Date(e.timestamp * 1000).toLocaleTimeString([], { hour12: false }) : ''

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
  <div class="rules-page__ph">
    <h2>
      Recent requests <span class="rules-page__count">{{ requests.length }}</span>
    </h2>
    <span class="rules-page__muted">the ones a rule acted on</span>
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
  <StatusPanel
    v-else
    title="No requests yet"
    text="A request a rule answered, delayed or broke shows up here and among the HTTP dumps."
  />
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.proxy-recent__did {
  @apply px-1.5 rounded text-2xs font-mono font-semibold whitespace-nowrap;
  @apply bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300;
}
</style>
