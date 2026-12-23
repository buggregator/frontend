<script lang="ts" setup>
import { useMediaQuery, useTitle } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { LayoutBase, LayoutSidebar, SetupGuide } from '@/widgets/ui'
import {
  ChatTable,
  countOf,
  ModelTable,
  onGenAIStored,
  TotalsStrip,
  useGenAIApi,
  type GenAIChat
} from '@/entities/genai'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { IconSvg, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { listVisit, NO_FILTERS, takeVisit, toLlmQuery, useLlmChats, useLlmQuery } from '../../lib'
import LlmCallsBar from './llm-calls-bar.vue'
import LlmCallsHeader from './llm-calls-header.vue'

// Chats with language models (#11947, design #11945): a table with totals; a
// row opens the whole chat on its page. The filters are in the URL.
useTitle('LLM calls | Buggregator')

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
// The full table leaves no room for the prompt here.
const isTablet = useMediaQuery('(max-width: 1023px)')
const layout = computed(() => {
  if (isPhone.value) return 'phone'
  return isTablet.value ? 'narrow' : 'full'
})

// ---- to a chat and back -------------------------------------------------------
const body = ref<HTMLElement | null>(null)
const scroller = () => body.value?.closest('main')

const openChat = (chat: GenAIChat) => {
  listVisit.value = {
    key: visitKey(),
    chatIds: rows.value.map((c) => c.id),
    chatId: chat.id,
    scrollTop: scroller()?.scrollTop ?? 0,
    isReturning: false
  }
  router.push({
    name: RouteName.LlmChat,
    params: { chatId: chat.id },
    query: toLlmQuery(filters.value)
  })
}
if (visit) {
  const stop = watch(state, async () => {
    if (state.value === 'loading') return
    stop()
    await nextTick()
    scroller()?.scrollTo({ top: visit.scrollTop })
    Array.from(body.value?.querySelectorAll<HTMLElement>('[data-chat-id]') ?? [])
      .find((el) => el.dataset.chatId === visit.chatId)
      ?.querySelector('button')
      ?.focus({ preventScroll: true })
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
const isByModel = ref(true)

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
</script>

<template>
  <LayoutBase heading="LLM calls">
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template #header>
      <LlmCallsHeader
        :with-help="state !== 'empty'"
        :count="state === 'ready' || state === 'no-match' ? total : null"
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
          <TotalsStrip
            v-if="totals"
            :total="totals.total"
          >
            <button
              v-if="!isPhone"
              type="button"
              class="llm-calls__by-model"
              :aria-expanded="isByModel"
              @click="isByModel = !isByModel"
            >
              By model
              <IconSvg
                :name="isByModel ? 'chevron-up' : 'chevron-down'"
                size="xs"
              />
            </button>
          </TotalsStrip>
          <ModelTable
            v-if="totals && isByModel && !isPhone"
            :models="totals.models"
            @pick="setFilters({ model: $event })"
          />

          <div
            class="llm-calls__pending"
            role="status"
          >
            <button
              v-if="pendingCount"
              type="button"
              data-test="genai-pending"
              @click="toNewChats"
            >
              {{ countOf(pendingCount, 'chat') }} with new calls
            </button>
          </div>
          <ChatTable
            :chats="rows"
            :layout="layout"
            :marks="marks"
            @select="openChat"
          />
          <p class="llm-calls__footer">
            {{ rows.length }} of {{ total }} {{ total === 1 ? 'chat' : 'chats' }}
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
  </LayoutBase>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.llm-calls {
  @include g.tokens;
}

.llm-calls__main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 20px 20px;

  @media (max-width: 767px) {
    padding: 10px 0 20px;

    > :not(.chat-table) {
      margin-inline: 12px;
    }
  }
}

.llm-calls__by-model {
  @include g.button;
}

.llm-calls__pending {
  position: sticky;
  top: 53px;
  z-index: 1;
  display: flex;
  justify-content: center;
  height: 0;

  button {
    @include g.focus;

    height: 28px;
    padding: 0 12px;
    border-radius: 4px;
    background: #2563eb;
    color: #fff;
    font-size: 12px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgb(0 0 0 / 20%);
  }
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
