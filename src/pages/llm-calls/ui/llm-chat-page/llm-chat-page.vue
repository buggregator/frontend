<script lang="ts" setup>
import { useEventListener, useMediaQuery, useTitle } from '@vueuse/core'
import { computed, nextTick, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { LayoutBase, LayoutSidebar } from '@/widgets/ui'
import {
  CallIndex,
  ChatSummary,
  ChatView,
  countOf,
  isEmptyTurn,
  NotRecorded,
  onGenAIStored,
  type GenAICall
} from '@/entities/genai'
import { isCommandPaletteOpen } from '@/shared/lib/command-palette'
import { isTextFieldFocused } from '@/shared/lib/use-keyboard-nav'
import { RouteName } from '@/shared/types'
import { IconSvg, SkeletonLoader, StatusPanel } from '@/shared/ui'
import { listVisit, updateVisit, useCallDetail, useChat, useChatQuery, useChatScroll } from '../../lib'
import { CallPanel } from '../call-panel'
import CallsDrawer from './calls-drawer.vue'
import LlmChatHeader from './llm-chat-header.vue'
import { useChatView } from './use-chat-view'

// A whole chat with a model (#11947, design #11945): its text once, top to
// bottom, every call at its place; beside it the list of calls, or one call.
const router = useRouter()
const { chatId, callId, tab, filterQuery, chatRoute, openCall, setTab, renameChat, listRoute, toList } =
  useChatQuery()
const { state, error, isDeleted, chat, messages, textError, newIds, load, refresh, ensure } =
  useChat(chatId)
const { turns, tree, blocks, shown, pick, expand, reveal } = useChatView(chat, callId)

const title = computed(() => {
  if (chat.value) return chat.value.prompt || 'Prompt not recorded'
  return state.value === 'error' ? 'Chat' : 'Loading…'
})
useTitle(computed(() => `${title.value} | LLM calls | Buggregator`))

// ---- the open call --------------------------------------------------------------
const isWide = useMediaQuery('(min-width: 1280px)')
const isSingle = computed(() => turns.value.length === 1)
const isDrawerOpen = ref(false)

const byId = computed(() => new Map(turns.value.map((t) => [t.id, t])))
const picked = computed(() => byId.value.get(callId.value) ?? null)
// A chat of one call: that call, without a list of one.
const open = computed(() => picked.value ?? (isSingle.value ? turns.value[0] : null))
const isPanelOpen = computed(() => !!open.value && (isWide.value || !!picked.value || isDrawerOpen.value))
const detailId = computed(() => (isPanelOpen.value ? open.value!.id : ''))
const call = useCallDetail(detailId)

const at = computed(() => (open.value ? turns.value.indexOf(open.value) : -1))

// ---- the text -------------------------------------------------------------------
const text = ref<HTMLElement | null>(null)
const { viewId, isAtEnd, update, toCall, follow, blockOf } = useChatScroll(text, ensure)

// Goes to a call; again when its text is in: until then its height is a guess.
const showCall = async (id: string) => {
  reveal(id)
  await toCall(id)
  await ensure([id])
  await toCall(id)
}
const goTo = (id: string) => {
  isDrawerOpen.value = false
  return showCall(id)
}
const openAndShow = async (id: string) => {
  isDrawerOpen.value = false
  await openCall(id)
  await showCall(id)
}
const closeCall = async () => {
  const id = callId.value
  isDrawerOpen.value = false
  if (!id) return
  await openCall('')
  await nextTick()
  blockOf(id)?.querySelector<HTMLElement>('[data-test="genai-call-line"]')?.focus({ preventScroll: true })
}
const backToCalls = async () => {
  await closeCall()
  isDrawerOpen.value = !isWide.value
}
// A call of the run may be in another chat.
const openFromRun = (other: GenAICall) =>
  byId.value.has(other.id)
    ? openAndShow(other.id)
    : router.push(chatRoute(other.chat_id || other.id, other.id, 'run'))
const showRunInList = () =>
  router.push({ name: RouteName.LlmCalls, query: { window: 'all', trace: open.value!.trace_id } })

const isNotRecorded = computed(() => {
  const loaded = turns.value.flatMap((t) => messages.value.get(t.id) ?? [])
  return !!loaded.length && loaded.every(isEmptyTurn) && turns.value.every((t) => !t.prompt && !t.error)
})

// ---- opening ----------------------------------------------------------------------
// At the top; at the call of the link; from a list of failures at the first one.
const start = async () => {
  const failed = filterQuery.value.errors === 'yes' ? turns.value.find((t) => t.error)?.id : ''
  const target = byId.value.has(callId.value) ? callId.value : failed
  await nextTick()
  if (target && turns.value[0].id !== target) await showCall(target)
  update()
}
watch(state, () => {
  if (state.value === 'ready') start()
}, { flush: 'post' })
watch(blocks, () => nextTick(update))
// The server may know the chat by another id now.
watch(() => chat.value?.id, (id) => {
  if (id && chatId.value && id !== chatId.value) renameChat(id)
})

// ---- live -------------------------------------------------------------------------
// At the end the text follows; higher up it stays, and a button says so.
const waiting = ref(0)
onGenAIStored(() => {
  refresh()
  call.refresh()
})
watch(newIds, (ids) => {
  if (!ids.length) return
  if (isAtEnd.value) follow()
  else waiting.value += ids.length
})
watch(isAtEnd, () => {
  if (isAtEnd.value) waiting.value = 0
})
watch(chatId, () => (waiting.value = 0))
const toLatest = async () => {
  waiting.value = 0
  const last = turns.value.at(-1)!.id
  await showCall(last)
  if (blockOf(last) === text.value?.querySelector('.chat-view')?.lastElementChild) await follow()
}

// ---- the list this chat is of -------------------------------------------------------
const place = computed(() => {
  const ids = listVisit.value?.chatIds ?? []
  const i = ids.indexOf(chatId.value)
  return { previous: ids[i - 1] ?? '', next: i < 0 ? '' : (ids[i + 1] ?? '') }
})
const goToChat = (id: string) => {
  updateVisit({ chatId: id })
  router.replace(chatRoute(id))
}
onBeforeRouteLeave((to) => updateVisit({ isReturning: to.name === RouteName.LlmCalls }))

// The panel and the drawer have their own Escape when the focus is in them.
useEventListener(document, 'keydown', (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || e.defaultPrevented || isTextFieldFocused() || isCommandPaletteOpen.value) return
  if (document.documentElement.classList.contains('sidebar-overlay')) return
  if (callId.value || isDrawerOpen.value) closeCall()
  else toList()
})
</script>

<template>
  <LayoutBase :heading="title">
    <template #sidebar>
      <LayoutSidebar />
    </template>

    <template #header>
      <LlmChatHeader
        :title="title"
        :list="listRoute"
        :previous="place.previous"
        :next="place.next"
        @go="goToChat"
      />
    </template>

    <div class="llm-chat">
      <div
        v-if="state !== 'ready' || !chat"
        class="llm-chat__state"
      >
        <StatusPanel
          v-if="state === 'error'"
          :tone="isDeleted ? 'empty' : 'error'"
          :title="isDeleted ? 'No such chat' : 'Could not load the chat'"
          :text="isDeleted ? 'Its calls were deleted. New calls are on the LLM calls page.' : error"
          :action-label="isDeleted ? 'All LLM calls' : 'Try again'"
          @action="isDeleted ? router.push({ name: RouteName.LlmCalls }) : load()"
        />
        <SkeletonLoader
          v-else
          variant="card"
          :rows="4"
          aria-label="Loading the chat"
        />
      </div>

      <template v-else>
        <ChatSummary
          :chat="chat"
          class="llm-chat__summary"
        >
          <button
            v-if="!isWide"
            type="button"
            class="llm-chat__calls"
            aria-haspopup="dialog"
            data-test="genai-open-calls"
            @click="isDrawerOpen = true"
          >
            Calls {{ chat.calls }}{{ chat.errors ? ` · ${chat.errors} failed` : '' }}
          </button>
        </ChatSummary>

        <div class="llm-chat__columns">
          <div
            ref="text"
            class="llm-chat__text"
          >
            <NotRecorded
              v-if="isNotRecorded"
              :service="chat.services.join(', ')"
              is-chat
            />
            <ChatView
              :turns="turns"
              :tree="tree"
              :blocks="blocks"
              :messages="messages"
              :open-id="picked?.id ?? ''"
              :new-ids="newIds"
              @open="openCall"
              @pick="pick"
              @expand="expand"
            />
            <div
              class="llm-chat__float"
              role="status"
            >
              <button
                v-if="textError"
                type="button"
                @click="update"
              >
                Could not load a part of the chat. Try again
              </button>
              <button
                v-else-if="waiting"
                type="button"
                class="llm-chat__new"
                data-test="genai-new-calls"
                @click="toLatest"
              >
                {{ countOf(waiting, 'new call') }}
                <IconSvg
                  name="arrow-down"
                  size="xs"
                />
              </button>
              <button
                v-else-if="turns.length > 20 && !isAtEnd"
                type="button"
                data-test="genai-latest"
                @click="toLatest"
              >
                Latest
                <IconSvg
                  name="arrow-down"
                  size="xs"
                />
              </button>
            </div>
          </div>

          <div
            v-if="!isWide && (isPanelOpen || isDrawerOpen)"
            class="llm-chat__scrim"
            @click="closeCall"
          />
          <CallPanel
            v-if="isPanelOpen && open"
            :key="`${isWide}-${isSingle}`"
            class="llm-chat__side"
            :call="open"
            :number="at + 1"
            :detail="call.detail.value?.id === open.id ? call.detail.value : null"
            :run="call.run.value"
            :state="call.state.value"
            :error="call.error.value"
            :deleted="call.isDeleted.value"
            :tab="tab"
            :single="isSingle"
            :modal="!isWide"
            :has-previous="at > 0"
            :has-next="at < turns.length - 1"
            @close="closeCall"
            @back="backToCalls"
            @retry="call.reload"
            @step="openAndShow(turns[at + $event].id)"
            @open="openFromRun"
            @update:tab="setTab"
            @only-run="showRunInList"
          />
          <component
            :is="isWide ? 'aside' : CallsDrawer"
            v-else-if="isWide || isDrawerOpen"
            class="llm-chat__side"
            aria-label="Calls"
            @close="isDrawerOpen = false"
          >
            <CallIndex
              class="llm-chat__index"
              :turns="turns"
              :tree="tree"
              :shown="shown"
              :view-id="viewId"
              @open="openAndShow"
              @goto="goTo"
            >
              <button
                v-if="!isWide"
                type="button"
                class="llm-chat__close"
                aria-label="Close the calls"
                title="Close (Esc)"
                @click="isDrawerOpen = false"
              >
                <IconSvg
                  name="times"
                  size="xs"
                />
              </button>
            </CallIndex>
          </component>
        </div>
      </template>
    </div>
  </LayoutBase>
</template>

<style lang="scss" scoped>
@use 'src/entities/genai/ui/genai' as g;

.llm-chat {
  @include g.tokens;
}

.llm-chat__state {
  padding: 14px 20px;
}

.llm-chat__summary {
  position: sticky;
  top: 0;
  z-index: 3;
}

.llm-chat__calls {
  @include g.button;
}

.llm-chat__columns {
  @media (min-width: 1280px) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(440px, 34vw, 600px);
    align-items: start;
  }
}

.llm-chat__text {
  min-width: 0;
  padding: 16px 24px 72px;

  > :not(.llm-chat__float) {
    max-width: 860px;
    margin-inline: auto;
  }

  > .not-recorded {
    margin-bottom: 12px;
  }

  @media (max-width: 767px) {
    padding: 12px 12px 80px;
  }
}

.llm-chat__float {
  position: sticky;
  bottom: 16px;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 0;

  button {
    @include g.button;

    box-shadow: 0 4px 12px rgb(0 0 0 / 20%);
  }

  .llm-chat__new,
  .llm-chat__new:hover {
    border-color: #2563eb;
    background: #2563eb;
    color: #fff;
    font-weight: 600;
  }
}

.llm-chat__side {
  @media (min-width: 1280px) {
    position: sticky;
    top: 45px;
    height: calc(100vh - var(--hdr-row, 3rem) - 45px);
    border-left: 1px solid var(--g-line);
    background: var(--g-bg);
  }
}

.llm-chat__index {
  height: 100%;
}

.llm-chat__close {
  @include g.icon-button;

  margin-left: auto;
}

.llm-chat__scrim {
  position: fixed;
  inset: 0;
  z-index: var(--z-overlay);
  background: rgb(3 7 18 / 50%);
}
</style>
