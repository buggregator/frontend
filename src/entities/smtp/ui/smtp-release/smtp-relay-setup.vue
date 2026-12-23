<script lang="ts" setup>
import { computed, ref, useId } from 'vue'
import { CodeSnippet, Tabs as TabBar, tabIdOf } from '@/shared/ui'
import type { SmtpRelayInfo } from '../../lib/smtp-relay'

// How to turn release on, for the dialog and Settings: the config lines that
// are missing. The values are examples; the password goes in a file or env.
type Props = { info: SmtpRelayInfo }

const props = defineProps<Props>()

const KINDS = [
  { id: 'yaml', label: 'Config file' },
  { id: 'env', label: 'Environment' }
]
const kind = ref('yaml')
const panelId = useId()

const needsAllowList = computed(() => props.info.configured && !props.info.enabled)

const yaml = computed(() =>
  needsAllowList.value
    ? 'smtp_relay:\n  allowed_recipients: ["me@example.com", "*@mycompany.com"]'
    : 'smtp_relay:\n  host: smtp.gmail.com\n  port: 587\n  tls: starttls\n  username: me@gmail.com\n  password_file: /run/secrets/smtp_password\n  allowed_recipients: ["me@gmail.com"]'
)

const env = computed(() =>
  needsAllowList.value
    ? 'SMTP_RELAY_ALLOWED_RECIPIENTS=me@example.com'
    : 'SMTP_RELAY_HOST=smtp.gmail.com\nSMTP_RELAY_USERNAME=me@gmail.com\nSMTP_RELAY_PASSWORD=app-password\nSMTP_RELAY_ALLOWED_RECIPIENTS=me@gmail.com'
)
</script>

<template>
  <div
    class="relay-setup"
    data-test="smtp-relay-setup"
  >
    <p class="relay-setup__text">
      {{
        needsAllowList
          ? 'Name the addresses Buggregator may send to:'
          : 'Buggregator needs an outgoing SMTP server: your mail provider, or Mailpit for a test.'
      }}
    </p>
    <TabBar
      v-model="kind"
      :tabs="KINDS"
      label="Where to set it"
      :panel-id="panelId"
    />
    <div
      :id="panelId"
      role="tabpanel"
      :aria-labelledby="tabIdOf(panelId, kind)"
    >
      <CodeSnippet
        :code="kind === 'yaml' ? yaml : env"
        :language="kind === 'yaml' ? 'yaml' : 'dotenv'"
        :title="kind === 'yaml' ? 'buggregator.yaml' : '.env'"
      />
    </div>
    <p class="relay-setup__text">
      Then restart Buggregator. Without auth, sending works only to the allowed addresses, and only
      when Buggregator runs directly on this machine and you open it on localhost. In Docker or
      behind a proxy, turn auth on.
    </p>
  </div>
</template>

<style lang="scss" scoped>
.relay-setup {
  @apply flex flex-col gap-2;
}

.relay-setup__text {
  @apply text-sm text-gray-700 dark:text-gray-300;

  code {
    @apply font-mono text-xs;
  }
}
</style>
