<script lang="ts" setup>
import { useElementSize, useMediaQuery } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { PageFrame, SetupGuide } from '@/widgets/ui'
import {
  chatListRow,
  ChatTable,
  ModelTable,
  onGenAIStored,
  TotalsStrip,
  useGenAIApi,
  type GenAIChat
} from '@/entities/genai'
import { countOf, plainCountOf } from '@/shared/lib/formats/count-text'
import { usePaneTitle, useRoomFor, useRowList } from '@/shared/lib/shell'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, RowList, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { listVisit, NO_FILTERS, takeVisit, toLlmQuery, useLlmChats, useLlmQuery } from '../../lib'
import LlmCallsBar from './llm-calls-bar.vue'
import LlmCallsControls from './llm-calls-controls.vue'

// Chats with language models (#11947, design #11945): a table with totals; a
// row opens the whole chat on its page. The filters are in the URL.
usePaneTitle('LLM calls | Buggregator')

const router = useRouter()
const { activeProjectKey } = storeToRefs(useEventsStore())

const { filters, search, setFilters } = useLlmQuery()
const visitKey = () => JSON.stringify([activeProjectKey.value, toLlmQuery(filters.value)])
const visit = takeVisit(visitKey())
const {
  state,
  error,
  rows,
  total,
  totals,
  marks,
  pendingCount,
  hasMore,
  isLoadingMore,
  load,
  refresh,
  showPending,
  loadMore
} = useLlmChats(filters, activeProjectKey, visit?.chatIds.length)

const showEverything = () => setFilters({ ...NO_FILTERS, window: 'all' })

const isPhone = useMediaQuery('(max-width: 767px)')
const body = ref<HTMLElement | null>(null)
// By the room of the page, not of the window: the menu beside it is wide in one
// look and narrow in another. The columns of numbers take 760 px of the full
// table and 454 px of the narrow one; the rest is for the prompt.
const { width } = useElementSize(body, { width: 1040, height: 0 })
const layout = computed(() => {
  if (isPhone.value || width.value < 640) return 'phone'
  return width.value < 1000 ? 'narrow' : 'full'
})

// The table of models has no room in a pane as narrow as a phone.
const hasModels = useRoomFor({ pane: 640, window: 768 })

// ---- to a chat and back -------------------------------------------------------
const scroller = () => body.value?.closest('main, [data-scroller]')

const openChat = (chat: GenAIChat) => {
  listVisit.value = {
    key: visitKey(),
    chatIds: rows.value.map((c) => c.id),
    chatId: chat.id,
    scrollTop: scroller()?.scrollTop ?? 0,
    isReturning: false
  }
  router.push(chatRoute(chat.id))
}
// Beside the open chat (Desk): what J and K go through.
const chatRoute = (id: string) => ({
  name: RouteName.LlmChat,
  params: { chatId: id },
  query: toLlmQuery(filters.value)
})
const rowButton = (id: string) =>
  Array.from(body.value?.querySelectorAll<HTMLElement>('[data-chat-id]') ?? [])
    .find((el) => el.dataset.chatId === id)
    ?.querySelector('button')
const chatRows = computed(() =>
  rows.value.map((chat) => chatListRow(chat, chatRoute(chat.id), marks.value[chat.id]))
)
// The wide table has buttons, no links: the keys walk them.
const focusedChat = () =>
  document.activeElement?.closest<HTMLElement>('[data-chat-id]')?.dataset.chatId
const walkTable = (by: 1 | -1) => {
  const at = rows.value.findIndex(({ id }) => id === focusedChat())
  const next = rows.value[Math.max(0, Math.min(rows.value.length - 1, at + by))]
  const button = next && rowButton(next.id)
  button?.closest('tr')?.scrollIntoView({ block: 'nearest' })
  button?.focus({ preventScroll: true })
}
const asRows = useRowList(
  () => chatRows.value,
  () => state.value === 'loading',
  (isRows) =>
    isRows
      ? {}
      : {
          step: walkTable,
          marked: () => {
            const id = focusedChat()
            return id && chatRoute(id)
          }
        }
)
if (visit) {
  const stop = watch(state, async () => {
    if (state.value === 'loading') return
    stop()
    await nextTick()
    scroller()?.scrollTo({ top: visit.scrollTop })
    rowButton(visit.chatId)?.focus({ preventScroll: true })
  })
}

// ---- live ---------------------------------------------------------------------
// Reading further down: new rows on top would push the page away.
onGenAIStored(
  () => refresh((scroller()?.scrollTop ?? 0) > 40),
  () => activeProjectKey.value
)
const toNewChats = async () => {
  showPending()
  await nextTick()
  scroller()?.scrollTo({ top: 0 })
  body.value?.querySelector<HTMLElement>('[data-chat-id] button')?.focus({ preventScroll: true })
}

// ---- totals and clear ---------------------------------------------------------
const isByModel = ref(false)

const { clear } = useGenAIApi()
const clearCalls = async () => {
  const where = activeProjectKey.value ? 'this project' : 'every project'
  const question = `Delete all LLM calls in ${where}? This cannot be undone. Their HTTP dumps and traces stay.`
  if (!window.confirm(question)) return
  try {
    await clear(activeProjectKey.value)
    // The server sends no notice of it.
    await load()
  } catch (e) {
    showToast(`Could not delete the calls. ${e instanceof Error ? e.message : ''}`)
  }
}

const count = computed(() =>
  state.value === 'ready' || state.value === 'no-match' ? { shown: total.value } : null
)
</script>

<template>
  <PageFrame
    title="LLM calls"
    :count="count"
  >
    <template #controls>
      <LlmCallsControls
        :with-help="state !== 'empty'"
        @clear="clearCalls"
      />
    </template>

    <LlmCallsBar
      v-if="state !== 'empty'"
      v-model:search="search"
      :filters="filters"
      :totals="totals"
      @change="setFilters"
    />
    <div class="llm-calls">
      <div
        ref="body"
        class="llm-calls__main"
        :class="{ 'llm-calls__main--rows': asRows && state === 'ready' }"
      >
        <SkeletonLoader
          v-if="state === 'loading'"
          variant="card"
          :rows="6"
          aria-label="Loading LLM calls"
        />
        <StatusPanel
          v-else-if="state === 'error'"
          tone="error"
          title="Could not load the LLM calls"
          :text="error"
          action-label="Try again"
          @action="load"
        />
        <SetupGuide
          v-else-if="state === 'empty'"
          section-id="llm-calls"
          section-title="LLM calls"
          data-test="genai-empty"
        />
        <StatusPanel
          v-else-if="state === 'no-match'"
          title="No chats match"
          text="No call fits this period and these filters."
          action-label="Show all chats"
          @action="showEverything"
        />

        <template v-else>
          <!-- In a list as narrow as this the totals would take half a screen: W. -->
          <TotalsStrip
            v-if="totals && !asRows"
            :total="totals.total"
          >
            <button
              v-if="hasModels"
              type="button"
              class="llm-calls__by-model"
              :aria-expanded="isByModel"
              data-test="genai-by-model"
              @click="isByModel = !isByModel"
            >
              {{ isByModel ? 'Hide models' : 'By model' }}
            </button>
          </TotalsStrip>
          <ModelTable
            v-if="totals && isByModel && hasModels"
            :models="totals.models"
            @pick="setFilters({ model: $event })"
          />

          <div
            class="llm-calls__pending"
            role="status"
          >
            <AppButton
              v-if="pendingCount"
              variant="primary"
              class="llm-calls__new"
              data-test="genai-pending"
              @click="toNewChats"
            >
              {{ countOf(pendingCount, 'chat') }} with new calls
            </AppButton>
          </div>
          <RowList
            v-if="asRows"
            class="llm-calls__rows"
            label="Chats, the last active first"
            :rows="chatRows"
          />
          <ChatTable
            v-else
            :chats="rows"
            :layout="layout"
            :marks="marks"
            @select="openChat"
          />
          <p class="llm-calls__footer">
            {{ rows.length }} of {{ plainCountOf(total, 'chat') }}
            <button
              v-if="hasMore"
              type="button"
              :disabled="isLoadingMore"
              @click="loadMore"
            >
              {{ isLoadingMore ? 'Loading…' : 'Show more' }}
            </button>
            <span
              v-if="error"
              role="alert"
            >{{ error }}</span>
          </p>
        </template>
      </div>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.llm-calls {
  @include g.tokens;
}

.llm-calls__main {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 1432px;
  min-width: 0;
  padding: 12px 16px 20px;

  @media (max-width: 767px) {
    padding: 10px 0 20px;

    > :not(.chat-table) {
      margin-inline: 12px;
    }

    > .status-panel {
      width: calc(100% - 24px);
    }
  }
}

.llm-calls__main--rows {
  gap: 0;
  padding: 0 0 12px;

  .llm-calls__pending {
    margin-block: 0;
  }
}

.llm-calls__by-model {
  @include g.focus;

  color: var(--g-accent);
  font-weight: 500;

  &:hover {
    text-decoration: underline;
  }
}

.llm-calls__pending {
  position: sticky;
  top: 53px;
  z-index: 1;
  display: flex;
  justify-content: center;
  height: 0;
  margin-block: -6px;
}

.llm-calls__new {
  box-shadow: 0 4px 12px rgb(0 0 0 / 20%);
}

.llm-calls__footer {
  padding: 8px 0;
  color: var(--g-muted);
  font-size: 12px;
  text-align: center;

  button {
    @include g.focus;

    margin-left: 8px;
    color: var(--g-accent);
  }
}
</style>
