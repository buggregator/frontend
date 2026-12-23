<script lang="ts" setup>
import { computed, nextTick, ref, useId } from 'vue'
import { IconSvg } from '@/shared/ui'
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
const methods = computed(() => [
  ...new Set([props.payload.request.method.toUpperCase(), ...METHODS])
])
const isDirect = !draft.value.url

const uid = useId()
const dialog = ref<HTMLDialogElement | null>(null)
const opener = ref<HTMLButtonElement | null>(null)
const answer = ref<HTMLElement | null>(null)

const open = async () => {
  reset()
  dialog.value?.showModal()
  await nextTick()
  dialog.value?.querySelector<HTMLElement>('input')?.focus()
}
const close = () => dialog.value?.close()
// Focus back on the button that opened it (Esc, Close or Cancel).
const onClosed = () => opener.value?.focus()

const submit = async () => {
  await send()
  await nextTick()
  const next = result.value
    ? answer.value
    : dialog.value?.querySelector<HTMLElement>('[aria-invalid="true"]')
  next?.focus()
  next?.scrollIntoView?.({ block: 'nearest' })
}
</script>

<template>
  <div class="http-replay">
    <button
      ref="opener"
      type="button"
      class="http-replay__open"
      title="Send this request again"
      data-test="http-replay-open"
      @click="open"
    >
      Replay
    </button>

    <dialog
      ref="dialog"
      class="http-replay__dialog"
      :aria-labelledby="`${uid}-title`"
      data-test="http-replay-dialog"
      @close="onClosed"
    >
      <form
        class="http-replay__form"
        novalidate
        @submit.prevent="submit"
      >
        <header class="http-replay__head">
          <h3
            :id="`${uid}-title`"
            class="http-replay__title"
          >
            Replay the request
          </h3>
          <button
            type="button"
            class="rule-icon"
            aria-label="Close"
            @click="close"
          >
            <IconSvg
              name="times"
              size="md"
            />
          </button>
        </header>

        <div class="http-replay__scroll">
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
            <div class="rule-field">
              <label
                class="rule-field__label"
                :for="`${uid}-method`"
              >Method</label>
              <select
                :id="`${uid}-method`"
                v-model="draft.method"
                class="rule-input rule-input--select rule-input--mono"
                :aria-invalid="errors.method ? 'true' : undefined"
              >
                <option
                  v-for="m in methods"
                  :key="m"
                  :value="m"
                >
                  {{ m }}
                </option>
              </select>
            </div>
            <div class="rule-field rule-field--grow">
              <label
                class="rule-field__label"
                :for="`${uid}-url`"
              >URL</label>
              <input
                :id="`${uid}-url`"
                v-model="draft.url"
                class="rule-input rule-input--mono"
                :class="{ 'rule-input--error': errors.url }"
                placeholder="https://api.example.com/users?page=2"
                spellcheck="false"
                autocomplete="off"
                :aria-invalid="errors.url ? 'true' : undefined"
                :aria-describedby="`${uid}-url-hint`"
                data-test="http-replay-url"
              >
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

          <div class="rule-field">
            <label
              class="rule-field__label"
              :for="`${uid}-body`"
            >Body</label>
            <textarea
              :id="`${uid}-body`"
              v-model="draft.body"
              class="rule-input rule-input--mono http-replay__body"
              :class="{ 'rule-input--error': errors.body }"
              rows="6"
              spellcheck="false"
              :aria-invalid="errors.body ? 'true' : undefined"
              :aria-describedby="lost || errors.body ? `${uid}-body-note` : undefined"
              data-test="http-replay-body"
            />
            <p
              v-if="lost || errors.body"
              :id="`${uid}-body-note`"
              :class="errors.body ? 'rule-field__error' : 'http-replay__lost'"
            >
              <span><IconSvg
                name="alert"
                size="sm"
              /> {{ errors.body }} {{ lost }} What is in this box is what goes out.</span>
            </p>
          </div>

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
        </div>

        <footer class="http-replay__foot">
          <button
            type="button"
            class="rule-btn"
            @click="close"
          >
            {{ result ? 'Close' : 'Cancel' }}
          </button>
          <button
            type="submit"
            class="rule-btn rule-btn--primary"
            :disabled="sending"
            :aria-busy="sending"
            data-test="http-replay-send"
          >
            {{ sending ? 'Sending…' : result ? 'Send again' : 'Send request' }}
          </button>
        </footer>
      </form>
    </dialog>
  </div>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-kit' as *;

// Beside «cURL» and «URL» in the dump's header: the same small button.
.http-replay__open {
  @apply flex items-center px-2 py-1 rounded text-2xs font-medium;
  @apply text-white bg-blue-600 hover:bg-blue-700;
  @apply focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400;
}

.http-replay__dialog {
  width: min(44rem, calc(100% - 2rem));
  max-width: none;
  max-height: calc(100dvh - 2rem);
  @apply p-0 rounded-lg overflow-hidden;
  @apply bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-700;

  &::backdrop {
    background: rgb(0 0 0 / 0.5);
  }
}

.http-replay__form {
  @apply flex flex-col;
  max-height: calc(100dvh - 2rem);
}

.http-replay__head {
  @apply flex items-center justify-between gap-2 px-4 py-2 border-b border-gray-200 dark:border-gray-700;
}

.http-replay__title {
  @apply text-base font-semibold;
}

.http-replay__scroll {
  @apply flex flex-col gap-3 p-4 min-h-0 overflow-auto;
}

.http-replay__real {
  @apply border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200;
}

.http-replay__line {
  @apply flex flex-wrap gap-3;
}

.http-replay__body {
  @apply h-auto py-2 resize-y;
}

.http-replay__lost {
  @apply text-xs text-amber-800 dark:text-amber-300;
}

.http-replay__answer:focus {
  outline: none;
}

.http-replay__foot {
  @apply flex justify-end gap-2 px-4 py-2 border-t border-gray-200 dark:border-gray-700;
}
</style>
