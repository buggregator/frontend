<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { countOf, FindingCard, useMcpLive, type McpFinding } from '@/entities/mcp'
import { usePaneTitle } from '@/shared/lib/shell'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { useMcpProblems } from '../../lib'
import McpFrame from '../mcp-frame.vue'
import McpState from '../mcp-state.vue'

// What is wrong between the agents and the MCP servers, with the proof of each:
// what is sure and what is a guess apart (#15199, design #14620).
usePaneTitle('MCP problems | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())
const { state, error, busy, sure, guesses, hidden, count, meta, load, refresh, mute } = useMcpProblems(activeProjectKey)
useMcpLive({ changed: refresh, project: () => activeProjectKey.value, also: ['mcp.server'] })

const hasHidden = ref(false)
const groups = computed(() => [
  { id: 'sure', title: 'For sure', text: '', list: sure.value },
  { id: 'guess', title: 'Looks like it', text: 'Good guesses. Check them before you change the code.', list: guesses.value },
  { id: 'hidden', title: 'Hidden', text: 'Nobody sees these on the list, and they are not counted.', list: hasHidden.value ? hidden.value : [] }
].filter(({ list }) => list.length))

const looked = computed(() => {
  const { calls, truncated, left_out: leftOut } = meta.value
  return [
    truncated && `Only the newest calls were looked at: ${calls.toLocaleString('en-US')}.`,
    leftOut && `${countOf(leftOut, 'more problem')} did not fit here.`
  ].filter(Boolean).join(' ')
})

const page = useTemplateRef<HTMLElement>('page')
const said = ref('')
const onMute = async ({ key }: McpFinding, muted: boolean) => {
  const buttons = () => [...(page.value?.querySelectorAll<HTMLElement>('[data-test="finding-mute"]') ?? [])]
  const at = buttons().findIndex((button) => button === document.activeElement)
  try {
    await mute(key, muted)
  } catch (e) {
    showToast(`Could not ${muted ? 'hide it' : 'show it again'}. ${e instanceof Error ? e.message : ''}`)
    return
  }
  said.value = muted ? 'Hidden.' : 'Shown again.'
  await nextTick()
  // The button went away with its card: the focus goes to the one in its place.
  if (at < 0 || (document.activeElement && document.activeElement !== document.body)) return
  const left = buttons()
  const next = left[Math.min(at, left.length - 1)] ?? page.value?.querySelector<HTMLElement>('[data-test="problems-hidden"]')
  ;(next ?? page.value)?.focus()
}
</script>

<template>
  <McpFrame
    :current="RouteName.McpProblems"
    heading="MCP problems"
    :problems="count"
  >
    <div class="rules-page">
      <McpState
        :state="state"
        what="the problems"
        :error="error"
        @retry="load"
      />
      <div
        v-if="state === 'loading' || state === 'ready'"
        ref="page"
        class="mcp-problems"
        tabindex="-1"
      >
        <SkeletonLoader
          v-if="state === 'loading'"
          variant="card"
          :rows="4"
          aria-label="Looking for problems"
        />
        <template v-else>
          <StatusPanel
            v-if="!count"
            :compact="!!hidden.length"
            :title="hidden.length ? 'Nothing else is wrong' : 'Nothing is wrong'"
            text="Buggregator looks at every call by itself and writes here when something breaks."
            data-test="mcp-no-problems"
          />
          <section
            v-for="group in groups"
            :key="group.id"
            class="mcp-problems__group"
            :aria-label="group.title"
            :data-test="`problems-${group.id}-list`"
          >
            <h2>{{ group.title }}</h2>
            <p v-if="group.text">
              {{ group.text }}
            </p>
            <FindingCard
              v-for="finding in group.list"
              :key="finding.key"
              :finding="finding"
              :busy="busy.has(finding.key)"
              @mute="onMute(finding, $event)"
            />
          </section>
          <p
            v-if="looked"
            class="mcp-problems__dim"
          >
            {{ looked }}
          </p>
          <p
            v-if="hidden.length"
            class="mcp-problems__hidden"
          >
            {{ hidden.length }} hidden.
            <AppButton
              variant="quiet"
              :aria-expanded="hasHidden"
              data-test="problems-hidden"
              @click="hasHidden = !hasHidden"
            >
              {{ hasHidden ? 'Put them away' : 'Look at them' }}
            </AppButton>
          </p>
        </template>
      </div>
      <p
        class="sr-only"
        role="status"
      >
        {{ said }}
      </p>
    </div>
  </McpFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.mcp-problems {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  min-height: 0;
  padding: 14px 16px 28px;
  overflow: auto;
  outline: none;

  > * {
    flex: none;
    width: 100%;
    max-width: 900px;
    margin-inline: auto;
  }

  @media (max-width: 767px) {
    padding-inline: 12px;
  }
}

.mcp-problems__group {
  display: flex;
  flex-direction: column;
  gap: 10px;

  h2 {
    font-size: 14px;
    font-weight: 600;
  }

  > p {
    margin-top: -6px;
    color: var(--text-3);
    font-size: 12.5px;
  }
}

.mcp-problems__dim,
.mcp-problems__hidden {
  color: var(--text-3);
  font-size: 12.5px;
}

.mcp-problems__hidden {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
