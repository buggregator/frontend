<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import {
  EntryRow,
  findEntries,
  startedText,
  whyNotText,
  type ListEntry,
  type McpListKind,
  type McpLists,
  type McpServer
} from '@/entities/mcp'
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton, EventNote, SearchField, SegmentedControl, SelectField } from '@/shared/ui'
import type { ServerKey, useMcpLists } from '../../lib'
import { ServerKeyField } from '../tool-caller'

// What a server offers: whose, which list, when it was asked for, and the rows.
type Props = {
  servers: McpServer[]
  serverId: string
  kind: McpListKind
  lists: McpLists
  entries: ListEntry[]
  shownId: string
  linkTo: (id: string) => RouteLocationRaw
  asking: Pick<ReturnType<typeof useMcpLists>, 'isAsking' | 'problem' | 'said' | 'ask'>
  serverKey: ServerKey
}
const props = defineProps<Props>()
const emit = defineEmits<{ server: [id: string]; kind: [kind: McpListKind] }>()

// A list may have thousands of them.
const PORTION = 200
const WORDS = { tools: 'tool', resources: 'resource', prompts: 'prompt' } as const

const options = computed(() => props.servers.map(({ id, name }) => ({ value: id, label: name })))
const kinds = computed(() => [
  { value: 'tools' as const, label: 'Tools', count: props.lists.tools.count },
  { value: 'resources' as const, label: 'Resources', count: props.lists.resources.count },
  { value: 'prompts' as const, label: 'Prompts', count: props.lists.prompts.count }
])
const list = computed(() => props.lists[props.kind])

const search = ref('')
const limit = ref(PORTION)
watch([search, () => props.serverId, () => props.kind], () => (limit.value = PORTION))
const found = computed(() => findEntries(props.entries, search.value))
const longest = computed(() => Math.max(1, ...props.entries.map(({ tokens }) => tokens)))

const asked = computed(() => {
  const { seen_at: at, by, client } = list.value
  if (!at) return ''
  return `Asked for by ${by === 'buggregator' ? 'Buggregator' : client || 'an agent'}, ${startedText(at)}.`
})
const sum = computed(() => {
  const { count, tokens_about: tokens } = list.value
  return count ? `${countOf(count, WORDS[props.kind])}, about ${countOf(tokens ?? 0, 'token')}` : ''
})
const missing = computed(() => (list.value.count ?? 0) - list.value.data.length)

const problem = computed(() => props.asking.problem.value)
watch(problem, () => {
  if (problem.value?.reason === 'key_needed') props.serverKey.set({ isOpen: true, place: 'list' })
})
const ask = () => props.asking.ask(props.serverKey.headers.value)
</script>

<template>
  <div class="tools-list__head">
    <SelectField
      label="Server"
      :options="options"
      :model-value="serverId"
      data-test="mcp-tools-server"
      @update:model-value="emit('server', $event)"
    />
    <SegmentedControl
      :options="kinds"
      :model-value="kind"
      label="What to show"
      block
      test-prefix="mcp-kind-"
      @update:model-value="emit('kind', $event)"
    />
    <div class="tools-list__asked">
      <p>
        <b v-if="sum">{{ sum }}</b>
        {{ asked }}
      </p>
      <AppButton
        v-if="list.refresh.can"
        icon="refresh"
        :busy="asking.isAsking.value"
        data-test="mcp-refresh"
        @click="ask"
      >
        {{ list.hash === null ? 'Ask the server' : 'Ask again' }}
      </AppButton>
    </div>
    <p
      v-if="!list.refresh.can"
      class="tools-list__dim"
      data-test="mcp-no-refresh"
    >
      {{ whyNotText(list.refresh.why_not) }} {{ list.hash === null ? 'No agent has asked for this list yet.' : 'This is the list an agent asked for.' }}
    </p>
    <EventNote
      v-if="problem"
      tone="err"
      role="alert"
      data-test="mcp-refresh-problem"
    >
      <b>{{ problem.title }}</b>
      <p>{{ problem.text }}</p>
    </EventNote>
    <form
      v-if="serverKey.key.isOpen && serverKey.key.place === 'list'"
      @submit.prevent="ask"
    >
      <ServerKeyField :server-key="serverKey" />
      <AppButton
        class="tools-list__with-key"
        type="submit"
        :busy="asking.isAsking.value"
      >
        Ask with this key
      </AppButton>
    </form>
    <p
      role="status"
      :class="asking.said.value.isBad ? 'tools-list__bad' : 'tools-list__dim'"
    >
      {{ asking.said.value.text }}
    </p>
    <SearchField
      v-if="entries.length > 1"
      v-model="search"
      :label="`Find in ${kind}`"
      placeholder="Name or description"
    />
  </div>

  <div class="rules-page__scroll">
    <EntryRow
      v-for="entry in found.slice(0, limit)"
      :key="entry.id"
      :entry="entry"
      :to="linkTo(entry.id)"
      :share="entry.tokens / longest"
      :selected="entry.id === shownId"
    />
    <p
      v-if="!found.length"
      class="tools-list__none"
      data-test="mcp-tools-none"
    >
      <template v-if="entries.length">
        Nothing here matches «{{ search.trim() }}».
      </template>
      <template v-else-if="list.hash === null">
        Nobody has asked for this list yet.
      </template>
      <template v-else>
        This server has no {{ kind }}.
      </template>
    </p>
    <AppButton
      v-if="found.length > limit"
      class="tools-list__more"
      data-test="mcp-tools-more"
      @click="limit += PORTION"
    >
      Show more, {{ (found.length - limit).toLocaleString('en-US') }} left
    </AppButton>
    <p
      v-if="missing > 0"
      class="tools-list__none"
    >
      The list is too long: {{ missing.toLocaleString('en-US') }} more are only counted.
    </p>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.tools-list__head {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 10px;
  padding: 10px 14px;

  > .search-field {
    flex: none;
  }

  > p:empty {
    display: none;
  }
}

.tools-list__asked {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  color: var(--text-3);
  font-size: 12.5px;

  p {
    flex: 1 1 160px;
  }

  b {
    display: block;
    color: var(--text);
    font-size: 13px;
  }
}

.tools-list__dim,
.tools-list__none {
  color: var(--text-3);
  font-size: 12.5px;
}

.tools-list__bad {
  color: var(--err);
  font-size: 12.5px;
}

.tools-list__with-key {
  margin-top: 10px;
}

.tools-list__none {
  padding: 12px 14px;
  border-top: 1px solid var(--edge);
}

.tools-list__more {
  margin: 10px 14px;
}
</style>
