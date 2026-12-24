<script lang="ts" setup>
import { computed, nextTick, ref, useId } from 'vue'
import { AppButton, AppDialog, IconSvg } from '@/shared/ui'
import { SelectField, TextArea, TextField } from '@/shared/ui/fields'
import { HeaderRows } from '@/shared/ui/header-rows'
import { useHttpReplay } from '../../lib/replay'
import type { HttpDump } from '../../types'
import HttpReplayAnswer from './http-replay-answer.vue'

// «Replay» on a captured request: the server sends it again, with changes if
// asked, and stores the exchange as a new dump. The parent gives a `key` per
// dump: the draft starts from the payload once.
type Props = { eventId: string; payload: HttpDump }

const props = defineProps<Props>()

const { draft, errors, error, sending, result, targetHost, lost, reset, send } = useHttpReplay(
  props.eventId,
  props.payload
)

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
const methods = computed(() =>
  [...new Set([props.payload.request.method.toUpperCase(), ...METHODS])].map((value) => ({ value }))
)
// As it was captured: typing a URL does not change it.
const isDirect = ref(!draft.value.url)
const bodyNote = computed(() => (lost ? `${lost} What is in this box is what goes out.` : ''))
const bodyError = computed(() =>
  errors.value.body ? `${errors.value.body} ${bodyNote.value}`.trim() : ''
)

const uid = useId()
const dialog = ref<InstanceType<typeof AppDialog> | null>(null)
const answer = ref<HTMLElement | null>(null)

const open = (event: Event) => {
  reset()
  dialog.value?.open(event, 'input')
}
const close = () => dialog.value?.close()

const submit = async () => {
  await send()
  await nextTick()
  const next = result.value
    ? answer.value
    : dialog.value?.el?.querySelector<HTMLElement>('[aria-invalid="true"]')
  next?.focus()
  next?.scrollIntoView?.({ block: 'nearest' })
}
</script>

<template>
  <div class="http-replay">
    <AppButton
      variant="primary"
      icon="replay"
      title="Send this request again"
      data-test="http-replay-open"
      @click="open"
    >
      Replay
    </AppButton>

    <AppDialog
      ref="dialog"
      title="Replay the request"
      width="lg"
      form
      data-test="http-replay-dialog"
      @submit="submit"
    >
      <p
        class="rule-callout http-replay__real"
        data-test="http-replay-real"
      >
        <span>
          <b>This is a real request</b>{{ targetHost ? ` to ${targetHost}` : '' }}, with the
          captured credentials. It can charge, delete or send something again. Proxy rules do
          not apply to it.
        </span>
      </p>

      <div class="http-replay__line">
        <div class="http-replay__method">
          <SelectField
            v-model="draft.method"
            label="Method"
            size="md"
            mono
            :options="methods"
            :invalid="!!errors.method"
            :described-by="`${uid}-url-hint`"
          />
        </div>
        <div class="http-replay__url">
          <TextField
            v-model="draft.url"
            label="URL"
            mono
            placeholder="https://api.example.com/users?page=2"
            spellcheck="false"
            autocomplete="off"
            :invalid="!!errors.url"
            :aria-describedby="`${uid}-url-hint`"
            data-test="http-replay-url"
          />
        </div>
      </div>
      <p
        :id="`${uid}-url-hint`"
        :class="errors.url || errors.method ? 'rule-field__error' : 'rule-field__hint'"
      >
        <template v-if="errors.url || errors.method">
          <span><IconSvg
            name="alert"
            size="sm"
          /> {{ errors.url || errors.method }}</span>
        </template>
        <template v-else-if="isDirect">
          This request was sent to Buggregator itself. Say where to send it. The address must be
          reachable from the Buggregator server.
        </template>
        <template v-else>
          The Buggregator server sends it, so the address must be reachable from there.
        </template>
      </p>

      <HeaderRows
        v-model="draft.headers"
        :error="errors.headers"
      />

      <TextArea
        v-model="draft.body"
        label="Body"
        mono
        rows="6"
        spellcheck="false"
        :error="bodyError"
        data-test="http-replay-body"
      >
        <template
          v-if="bodyNote"
          #hint
        >
          <span class="http-replay__lost"><IconSvg
            name="alert"
            size="sm"
          /> {{ bodyNote }}</span>
        </template>
      </TextArea>

      <p
        v-if="error"
        class="rule-callout"
        role="alert"
        data-test="http-replay-error"
      >
        {{ error }}
      </p>

      <div
        v-if="result"
        ref="answer"
        class="http-replay__answer"
        tabindex="-1"
        role="status"
      >
        <HttpReplayAnswer
          :result="result"
          @leave="close"
        />
      </div>

      <template #footer>
        <AppButton
          size="form"
          @click="close"
        >
          {{ result ? 'Close' : 'Cancel' }}
        </AppButton>
        <AppButton
          size="form"
          variant="primary"
          type="submit"
          :busy="sending"
          data-test="http-replay-send"
        >
          {{ sending ? 'Sending…' : result ? 'Send again' : 'Send request' }}
        </AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;

// No line box around the button: it would be taller than its neighbours.
.http-replay {
  display: flex;
}

.http-replay__real {
  @apply border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200;
}

.http-replay__line {
  @apply flex flex-wrap gap-3;
}

.http-replay__method {
  width: 8rem;
}

.http-replay__url {
  flex: 1 1 16rem;
  min-width: 0;
}

.http-replay__lost {
  @apply text-xs text-amber-800 dark:text-amber-300;
}

.http-replay__answer:focus {
  outline: none;
}
</style>
