<script lang="ts" setup>
import { computed, nextTick, useId, useTemplateRef, watch } from 'vue'
import { ArgsForm, SentCall, confirmText, whyNotText, type McpCan } from '@/entities/mcp'
import { RouteName } from '@/shared/types'
import { AppButton, CheckField, EventNote, SectionCard, StatusPanel } from '@/shared/ui'
import { OpenedState } from '@/shared/ui/list-panes'
import { useAnswerFile, type ServerKey, type ToolCall } from '../../lib'
import ServerKeyField from './server-key-field.vue'

// Calling the open tool: its arguments and the yes of the person on the left,
// what came back on the right.
type Props = {
  toolCall: ToolCall
  serverKey: ServerKey
  // Absent: an older server.
  can?: McpCan
  // What is called, and that it is a call made once more.
  what?: string
  isRepeat?: boolean
}
const props = withDefaults(defineProps<Props>(), { can: undefined, what: 'tool' })
// cannot: what to do instead. beside: what the answer is compared with.
defineSlots<{ cannot?: () => unknown; beside?: () => unknown }>()

const session = computed(() => props.toolCall.session.value)
const work = computed(() => session.value?.work)
const sent = computed(() => props.toolCall.sent)
const detail = computed(() => sent.value.detail.value)
const callTo = computed(() => ({ name: RouteName.McpCalls, query: { call: work.value?.callId } }))
const isBusy = computed(() => props.toolCall.isBusy.value)
const mustConfirm = computed(() => props.toolCall.mustConfirm.value)
const isUnsure = computed(() => !!work.value?.isUnsure && !work.value.isSure)

// Refused at the door, or by the tool itself.
const needsKey = computed(() => work.value?.problem?.reason === 'key_needed' || detail.value?.call.http_status === 401)
watch(needsKey, () => {
  if (needsKey.value) props.serverKey.set({ isOpen: true, place: 'call' })
}, { immediate: true })
const key = computed(() => props.serverKey.key)
const keyWords = computed(() => {
  if (key.value.isOpen && key.value.value) return { text: 'The key you typed goes along.', action: 'Change it' }
  return props.can?.key === 'in_memory'
    ? { text: 'The key of your agent goes along.', action: 'Use another one' }
    : { text: 'No key goes along.', action: 'Add one' }
})
const hasKeyHere = computed(() => key.value.isOpen && key.value.place === 'call')

const args = useTemplateRef<InstanceType<typeof ArgsForm>>('args')
const yes = useTemplateRef<HTMLElement>('yes')
const answer = useTemplateRef<HTMLElement>('answer')
const unsureId = useId()
const submit = async () => {
  const sending = props.toolCall.send(props.serverKey.headers.value)
  await nextTick()
  // Under the form on a narrow page: in sight while it works.
  if (isBusy.value) answer.value?.scrollIntoView?.({ block: 'nearest' })
  const end = await sending
  if (end === 'wrong') args.value?.focusWrong()
  if (end === 'unsure') yes.value?.querySelector('input')?.focus()
}
// «Stop» and the form of a question go away under the focus: it stays with the answer.
watch(() => detail.value?.call.state, async () => {
  if (!answer.value?.contains(document.activeElement)) return
  await nextTick()
  if (document.activeElement === document.body) answer.value?.focus({ preventScroll: true })
}, { flush: 'pre' })
// A key held down is one press; in a text it goes on making lines.
const onEnter = (event: KeyboardEvent) => {
  if (event.repeat && !(event.target instanceof HTMLTextAreaElement)) event.preventDefault()
}
const { isSaving, save } = useAnswerFile()
</script>

<template>
  <EventNote
    v-if="!can?.can"
    icon="info"
    data-test="mcp-no-call"
  >
    <b>It cannot be called from here.</b>
    <p>{{ whyNotText(can?.why_not) }}</p>
    <slot name="cannot" />
  </EventNote>
  <div
    v-else-if="session && work"
    class="tool-caller"
  >
    <SectionCard :title="isRepeat ? 'Repeat a call' : 'Call it'">
      <form
        class="tool-caller__form"
        novalidate
        data-test="mcp-call-form"
        @submit.prevent="submit"
        @keydown.enter="onEnter"
      >
        <p class="tool-caller__dim">
          The call is real: the server does the work{{ isRepeat ? ' once more' : '' }}, just like for an agent.
        </p>
        <ArgsForm
          ref="args"
          :key="session.callee.key"
          :editor="session.args"
          :what="what"
          label="Arguments"
        />

        <ServerKeyField
          v-if="hasKeyHere"
          :server-key="serverKey"
        />
        <p
          v-else
          class="tool-caller__dim"
        >
          {{ keyWords.text }}
          <button
            type="button"
            class="tool-caller__link"
            data-test="mcp-own-key"
            @click="serverKey.set({ isOpen: true, place: 'call' })"
          >
            {{ keyWords.action }}
          </button>
        </p>

        <EventNote
          v-if="mustConfirm"
          tone="warn"
          data-test="mcp-confirm"
        >
          <b>{{ confirmText(session.seen.tool) }}</b>
          <div ref="yes">
            <CheckField
              label="I understand, call it"
              :model-value="work.isSure"
              :described-by="isUnsure ? unsureId : undefined"
              @update:model-value="toolCall.setSure"
            />
          </div>
          <p
            v-if="isUnsure"
            :id="unsureId"
            class="tool-caller__error"
            role="alert"
          >
            Tick this first. Nothing was sent.
          </p>
        </EventNote>
        <EventNote
          v-if="work.problem"
          tone="err"
          role="alert"
          data-test="mcp-call-problem"
        >
          <b>{{ work.problem.title }}</b>
          <p>{{ work.problem.text }}</p>
          <p v-if="work.problem.reason === 'unsure'">
            <RouterLink
              class="tool-caller__link"
              :to="{ name: RouteName.McpCalls }"
            >
              Open the calls
            </RouterLink>
          </p>
        </EventNote>
        <div>
          <AppButton
            type="submit"
            variant="primary"
            icon="play"
            :busy="isBusy"
            data-test="mcp-call-send"
          >
            {{ isRepeat ? 'Send' : 'Call' }}
          </AppButton>
        </div>
      </form>
    </SectionCard>

    <section
      ref="answer"
      class="tool-caller__answer"
      aria-label="What came back"
      tabindex="-1"
    >
      <!-- Nothing of the call before: its answer is not the one to come. -->
      <div
        v-if="work.isSending"
        role="status"
        data-test="mcp-connecting"
      >
        <StatusPanel
          compact
          title="Connecting to the server…"
          :text="`The ${what} is called as soon as it answers.`"
        />
      </div>
      <SentCall
        v-else-if="detail"
        :detail="detail"
        :call-to="callTo"
        :busy="work.isActing"
        :is-saving="isSaving"
        :answer-title="isRepeat ? 'New answer' : undefined"
        @stop="toolCall.stop"
        @reply="toolCall.reply"
        @download="save(work.callId)"
      />
      <OpenedState
        v-else-if="work.callId"
        what="call"
        :state="sent.state.value"
        :is-deleted="sent.isDeleted.value"
        :error="sent.error.value"
        @retry="sent.load"
      />
      <StatusPanel
        v-else
        compact
        title="The answer comes here"
        text="Progress and questions of the server too."
      />
      <slot name="beside" />
    </section>
  </div>
</template>

<style lang="scss" scoped>
.tool-caller {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  align-items: start;

  @container (max-width: 700px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.tool-caller__form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tool-caller__answer {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;

  &:focus {
    outline: none;
  }
}

.tool-caller__dim {
  color: var(--text-3);
  font-size: 12.5px;
}

.tool-caller__link {
  color: var(--link);

  @media (max-width: 767px) {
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

.tool-caller__error {
  color: var(--err);
}
</style>
