<script lang="ts" setup>
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { countOf } from '@/shared/lib/formats/count-text'
import { AppButton, EventNote, SectionCard } from '@/shared/ui'
import { PlainTag } from '@/shared/ui/plain-tag'
import { durationText } from '../../lib/call-words'
import { insideKind, insideLink, TIES } from '../../lib/inside-link'
import type { McpInside } from '../../types'

// What the server sent to Buggregator while it worked on a call: errors,
// requests, logs. Exact and guessed are told apart in words.
type Props = {
  // null: not read yet, or it could not be.
  inside: McpInside | null
  error?: string
  // The call still runs: more may come.
  isOpen?: boolean
  timelineTo?: RouteLocationRaw
}
const props = withDefaults(defineProps<Props>(), { error: '', timelineTo: undefined })
const emit = defineEmits<{ retry: [] }>()

const isGuess = computed(() => props.inside?.tie === 'time')
const others = computed(() => props.inside?.other_calls_at_once ?? 0)
const rows = computed(() =>
  (props.inside?.items ?? []).map((item, i) => ({
    ...item,
    key: `${i}:${item.id}`,
    at: durationText(Math.max(0, item.offset_ms)),
    sub: [insideKind(item.kind), item.word, item.duration_ms && durationText(item.duration_ms)].filter(Boolean).join(', '),
    to: insideLink(item, props.inside?.trace_id ?? null)
  }))
)
// One trace may cover several calls: where the place in it is not known, an item is listed in each.
const isShared = computed(() => props.inside?.tie === 'trace' && others.value > 0)
</script>

<template>
  <SectionCard
    title="Inside the server"
    :count="rows.length || null"
    flush
    data-test="mcp-inside"
  >
    <template
      v-if="inside?.tie"
      #tags
    >
      <PlainTag
        :tone="isGuess ? 'warn' : 'ok'"
        :title="TIES[inside.tie].why"
      >
        {{ isGuess ? 'looks related' : 'exact' }}
      </PlainTag>
    </template>
    <template
      v-if="rows.length && timelineTo"
      #actions
    >
      <AppButton
        size="sm"
        icon="view-waterfall"
        :to="timelineTo"
        data-test="mcp-to-timeline"
      >
        Show on the timeline
      </AppButton>
    </template>

    <div
      v-if="error && !inside"
      class="call-inside__none"
      role="status"
    >
      Could not load it. {{ error }}
      <AppButton
        size="sm"
        @click="emit('retry')"
      >
        Try again
      </AppButton>
    </div>
    <p
      v-else-if="!inside"
      class="call-inside__none"
    >
      Looking…
    </p>
    <p
      v-else-if="!rows.length"
      class="call-inside__none"
    >
      {{ isOpen ? 'Nothing came from this server yet.' : 'Nothing came from this server during the call.' }}
      Point its errors or logs at Buggregator, and they show up here, under the call.
    </p>
    <template v-else>
      <EventNote
        v-if="isGuess"
        tone="warn"
        icon="help"
        class="call-inside__note"
        data-test="mcp-guess"
      >
        <b>This is a guess by time.</b>
        <p>
          No trace id came back from the server, so here is what Buggregator got while the call ran.
          <template v-if="others">
            {{ countOf(others, 'other call') }} ran at the same time, so some of it may belong there.
          </template>
        </p>
      </EventNote>
      <ul class="call-inside__rows">
        <li
          v-for="row in rows"
          :key="row.key"
          :class="{ 'call-inside__row--guess': row.tie === 'time' }"
          :style="{ '--d': Math.min(row.depth, 6) - 1 }"
        >
          <span class="call-inside__at">+{{ row.at }}</span>
          <div class="call-inside__what">
            <component
              :is="row.to ? RouterLink : 'span'"
              :to="row.to"
              class="call-inside__title"
              :class="{ 'call-inside__title--bad': row.is_error }"
            >
              {{ row.title || insideKind(row.kind) }}
            </component>
            <p class="call-inside__sub">
              {{ row.sub }}
            </p>
          </div>
        </li>
      </ul>
      <p
        v-if="inside.truncated || isShared"
        class="call-inside__none call-inside__foot"
      >
        <span v-if="inside.truncated">There is more than fits here. </span>
        <span v-if="isShared">{{ countOf(others, 'other call') }} ran at the same time: what does not say where it belongs is listed in each.</span>
      </p>
    </template>
  </SectionCard>
</template>

<style lang="scss" scoped>
.call-inside__none {
  padding: 8px 14px 10px;
  color: var(--text-2);
  font-size: 12.5px;
}

.call-inside__foot {
  border-top: 1px solid var(--edge);
}

.call-inside__note {
  margin: 10px 14px;
}

.call-inside__rows {
  font-size: 13px;

  li {
    display: grid;
    grid-template-columns: 68px minmax(0, 1fr);
    gap: 10px;
    padding: 8px 14px;
  }

  li + li {
    border-top: 1px solid var(--edge);
  }
}

.call-inside__at {
  @apply font-mono;

  color: var(--text-3);
  font-size: 12px;
  line-height: 20px;
}

.call-inside__what {
  min-width: 0;
  padding-left: calc(var(--d) * 14px);
  overflow-wrap: anywhere;
}

// A guess has a broken edge here and on the timeline.
.call-inside__row--guess .call-inside__what {
  margin-left: calc(var(--d) * 14px);
  padding-left: 10px;
  border-left: 2px dashed var(--line);
}

.call-inside__title {
  font-weight: 600;
}

a.call-inside__title {
  @media (max-width: 767px) {
    display: inline-flex;
    align-items: center;
    min-height: 40px;
  }

  &:hover {
    text-decoration: underline;
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
}

.call-inside__title--bad {
  color: var(--err);
}

.call-inside__sub {
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
