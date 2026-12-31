<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { formatDate, daysBetween } from '@/shared/lib/formats'
import { IconSvg } from '@/shared/ui'
import { foldCalls, type CallLine as Row } from '../../lib/call-folds'
import { clientName, countOf, durationText, isGroupedByTime } from '../../lib/call-words'
import type { McpRun } from '../../types'
import { McpTag } from '../mcp-tag'
import CallRow from './call-row.vue'

// One run of the agent: its head and its calls, equal ones folded.
type Props = {
  run: McpRun
  openId: string
  linkTo: (id: string) => RouteLocationRaw
  isLoadingMore?: boolean
}
const props = defineProps<Props>()
const emit = defineEmits<{ more: [] }>()

const rows = computed(() => foldCalls(props.run.calls))
const started = computed(() => {
  const at = new Date(props.run.started_at)
  return formatDate(at, daysBetween(at, new Date()) === 0 ? 'HH:mm:ss' : 'D MMM HH:mm:ss')
})

// A fold opens for the call that is open in it, and stays: the way back leads to its row.
const chosen = ref<Record<string, boolean>>({})
const isUnfolded = ({ key }: Row) => !!chosen.value[key]
const foldOfOpen = computed(() => rows.value.find(({ fold }) => fold?.calls.some(({ id }) => id === props.openId))?.key)
watch([() => props.openId, foldOfOpen], ([, key]) => {
  if (key) chosen.value = { ...chosen.value, [key]: true }
}, { immediate: true })
const toggle = (row: Row) => (chosen.value = { ...chosen.value, [row.key]: !isUnfolded(row) })
</script>

<template>
  <section
    class="run-calls"
    :aria-labelledby="`run-${run.id}`"
  >
    <header class="run-calls__head">
      <h3
        :id="`run-${run.id}`"
        class="run-calls__title"
      >
        {{ run.title }}
      </h3>
      <span>{{ started }}</span>
      <span>{{ clientName(run.client) }}</span>
      <span>{{ countOf(run.calls_total, 'call') }}</span>
      <span
        v-if="run.failed"
        class="run-calls__failed"
      >{{ run.failed }} failed</span>
      <McpTag
        v-if="isGroupedByTime(run)"
        title="Nothing in these calls says that they belong together: they came one soon after another. Two agents working at once may be mixed here."
      >
        grouped by time
      </McpTag>
    </header>
    <ul>
      <template
        v-for="row in rows"
        :key="row.key"
      >
        <li v-if="row.call">
          <CallRow
            :call="row.call"
            :to="linkTo(row.call.id)"
            :selected="row.call.id === openId"
          />
        </li>
        <li v-else-if="row.fold">
          <button
            type="button"
            class="run-calls__fold"
            :aria-expanded="isUnfolded(row)"
            @click="toggle(row)"
          >
            <span class="run-calls__top">
              <!-- eslint-disable-next-line buggregator/no-text-icons -- a multiplication sign: 12 times -->
              <span class="run-calls__name">{{ row.fold.name }} × {{ row.fold.calls.length }}</span>
              <span class="run-calls__time">{{ durationText(row.fold.duration) }}</span>
            </span>
            <span class="run-calls__sub"><IconSvg
              :name="isUnfolded(row) ? 'chevron-down' : 'chevron-right'"
              size="xs"
            /> one after another</span>
          </button>
          <ul v-if="isUnfolded(row)">
            <li
              v-for="call in row.fold.calls"
              :key="call.id"
            >
              <CallRow
                :call="call"
                :to="linkTo(call.id)"
                :selected="call.id === openId"
                nested
              />
            </li>
          </ul>
        </li>
      </template>
    </ul>
    <button
      v-if="run.calls_more"
      type="button"
      class="run-calls__more"
      :disabled="isLoadingMore"
      @click="emit('more')"
    >
      {{ isLoadingMore ? 'Loading…' : `Show ${countOf(run.calls_more, 'more call')}` }}
    </button>
  </section>
</template>

<style lang="scss" scoped>
@use '../mcp-row' as *;

.run-calls__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 10px;
  padding: 10px 14px 7px;
  border-top: 1px solid var(--edge);
  color: var(--text-3);
  font-size: 12.5px;
}

.run-calls__title {
  flex: 1 0 100%;
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.run-calls__failed {
  color: var(--err);
}

.run-calls__fold {
  @include row;
}

.run-calls__top {
  @include row-top;
}

.run-calls__name {
  @include row-name;
}

.run-calls__time {
  @include row-time;
}

.run-calls__sub {
  @include row-sub;

  gap: 4px;
}

.run-calls__more {
  @include row;

  color: var(--link);
  font-size: 12.5px;
}
</style>
