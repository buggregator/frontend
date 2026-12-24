<script lang="ts" setup>
import { computed, onMounted, ref, useId } from 'vue'
import { AppButton, AppDialog, CheckField, TextField } from '@/shared/ui'
import {
  LOCAL_ONLY_TEXT,
  ReleaseError,
  getStoredRecipients,
  parseRecipients,
  relayAddress,
  relaySender,
  setStoredRecipients,
  useSmtpRelay
} from '../../lib/smtp-relay'
import SmtpRelaySetup from './smtp-relay-setup.vue'

// «Send to inbox» on a caught email (#6605): the server's outgoing SMTP relay
// delivers it to a real mailbox, to see it on a phone or in a real client.
type Props = { eventId: string }

const props = defineProps<Props>()

const { info, state, load, release } = useSmtpRelay()
onMounted(() => load())

const uid = useId()
const dialog = ref<InstanceType<typeof AppDialog> | null>(null)

const recipients = ref(getStoredRecipients())
const rewriteTo = ref(false)
const sending = ref(false)
const sentTo = ref<string[]>([])
const error = ref('')

const parsed = computed(() => parseRecipients(recipients.value))
const max = computed(() => info.value?.max_recipients || 20)
const tooMany = computed(() => parsed.value.valid.length > max.value)
const toError = computed(() => {
  if (parsed.value.invalid.length) return `Not an address: ${parsed.value.invalid.join(', ')}`
  return tooMany.value ? `At most ${max.value} addresses.` : ''
})
const canSend = computed(
  () =>
    !!info.value?.enabled &&
    !sending.value &&
    parsed.value.valid.length > 0 &&
    parsed.value.invalid.length === 0 &&
    !tooMany.value
)
const allowed = computed(() => info.value?.allowed_recipients ?? [])

const open = (event: Event) => {
  sentTo.value = []
  error.value = ''
  dialog.value?.open(event)
}
const close = () => dialog.value?.close()

const send = async () => {
  if (!canSend.value) return
  sending.value = true
  error.value = ''
  sentTo.value = []
  try {
    sentTo.value = await release(props.eventId, parsed.value.valid, rewriteTo.value)
    setStoredRecipients(parsed.value.valid.join(', '))
  } catch (e) {
    error.value = e instanceof ReleaseError ? e.message : 'Sending failed.'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div
    v-if="state === 'ready' && info"
    class="smtp-release"
  >
    <AppButton
      :variant="info.enabled ? 'primary' : 'plain'"
      :aria-describedby="info.enabled ? undefined : `${uid}-off`"
      data-test="smtp-release-open"
      @click="open"
    >
      Send to inbox
    </AppButton>
    <span
      v-if="!info.enabled"
      :id="`${uid}-off`"
      class="smtp-release__off"
    >{{ info.configured ? 'Relay is off' : 'Relay not set up' }}</span>

    <AppDialog
      ref="dialog"
      title="Send to a real inbox"
      form
      data-test="smtp-release-dialog"
      @submit="send"
    >
      <!-- Not set up, or set up but off: say why and how. -->
      <template v-if="!info.enabled">
        <p
          v-if="info.configured && info.reason"
          class="smtp-release__reason"
          data-test="smtp-release-reason"
        >
          {{ info.reason }}
        </p>
        <SmtpRelaySetup :info="info" />
      </template>

      <template v-else>
        <p class="smtp-release__via">
          The message goes as caught through
          <strong>{{ relayAddress(info) }}</strong>, from
          <strong>{{ relaySender(info) }}</strong>.
        </p>

        <TextField
          :id="`${uid}-to`"
          v-model="recipients"
          label="To"
          inputmode="email"
          autocomplete="email"
          placeholder="me@example.com"
          :error="toError"
          data-test="smtp-release-to"
        >
          <template #hint>
            Separate several with commas.
            <template v-if="allowed.length">
              The server sends only to {{ allowed.join(', ') }}.
            </template>
          </template>
        </TextField>

        <div>
          <CheckField
            v-model="rewriteTo"
            label="Put these addresses in To"
            data-test="smtp-release-rewrite"
          />
          <p class="smtp-release__check-hint">
            Replaces To and drops Cc. Off: the headers stay as caught.
          </p>
        </div>

        <p
          v-if="info.local_only"
          class="smtp-release__note"
          data-test="smtp-release-local"
        >
          {{ LOCAL_ONLY_TEXT }}
        </p>

        <p
          v-if="sentTo.length"
          class="smtp-release__ok"
          role="status"
          data-test="smtp-release-ok"
        >
          Sent to {{ sentTo.join(', ') }}. Check the inbox, and the spam folder.
        </p>
        <p
          v-if="error"
          class="smtp-release__error"
          role="alert"
          data-test="smtp-release-error"
        >
          {{ error }}
        </p>
      </template>

      <template #footer>
        <AppButton
          size="form"
          @click="close"
        >
          {{ sentTo.length || !info.enabled ? 'Close' : 'Cancel' }}
        </AppButton>
        <AppButton
          v-if="info.enabled"
          size="form"
          variant="primary"
          type="submit"
          :disabled="!canSend && !sending"
          :busy="sending"
          data-test="smtp-release-send"
        >
          {{ sending ? 'Sending…' : 'Send' }}
        </AppButton>
      </template>
    </AppDialog>
  </div>
</template>

<style lang="scss" scoped>
.smtp-release {
  @apply inline-flex items-center gap-2;
}

.smtp-release__off {
  @apply text-xs text-gray-500 dark:text-gray-400;
}

.smtp-release__via,
.smtp-release__reason {
  @apply text-sm text-gray-700 dark:text-gray-300;
}

.smtp-release__reason {
  @apply p-2 rounded bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300;
}

.smtp-release__check-hint {
  @apply pl-6 text-xs text-gray-500 dark:text-gray-400;
}

.smtp-release__note {
  @apply text-xs text-amber-700 dark:text-amber-300;
}

.smtp-release__ok {
  @apply text-sm text-green-700 dark:text-green-400;
}

.smtp-release__error {
  @apply text-sm text-red-700 dark:text-red-400;
}
</style>
