<script lang="ts" setup>
import { computed, onMounted } from 'vue'
import { EventNote, SkeletonLoader, TableBase, TableBaseRow } from '@/shared/ui'
import { relayAddress, relaySender, useSmtpRelay } from '../../lib/smtp-relay'
import SmtpRelaySetup from './smtp-relay-setup.vue'

// Settings › Email relay (#6605): what the server's outgoing SMTP relay is set
// to, read-only. The relay lives in the server config; the password never
// reaches the browser.
const { info, state, load } = useSmtpRelay()
onMounted(() => load())

const status = computed(() => {
  if (!info.value) return ''
  if (info.value.enabled) return 'On'
  return info.value.configured ? 'Off' : 'Not set up'
})

const rows = computed(() => {
  const i = info.value
  if (!i?.configured) return []
  return [
    { label: 'Server', value: relayAddress(i) },
    { label: 'From', value: i.from || relaySender(i).replace(/^./, (c) => c.toUpperCase()) },
    {
      label: 'Allowed recipients',
      value: i.allowed_recipients?.length ? i.allowed_recipients.join(', ') : 'Any address'
    },
    { label: 'At most', value: `${i.max_recipients || 20} addresses per send` },
    ...(i.local_only
      ? [{ label: 'Works from', value: 'Run directly on this machine, opened on localhost (auth is off; not in Docker)' }]
      : [])
  ]
})
</script>

<template>
  <div
    class="relay-status"
    data-test="smtp-relay-status"
  >
    <div
      v-if="state === 'loading' || state === 'idle'"
      role="status"
      aria-label="Loading the email relay"
      data-test="smtp-relay-loading"
    >
      <SkeletonLoader variant="text" />
    </div>
    <p
      v-else-if="state === 'unavailable' || !info"
      class="relay-status__text"
      data-test="smtp-relay-unavailable"
    >
      This server cannot send email out. Update Buggregator to use the relay.
    </p>
    <template v-else>
      <p class="relay-status__line">
        <span
          class="relay-status__pill"
          :class="info.enabled ? 'relay-status__pill--on' : 'relay-status__pill--off'"
          data-test="smtp-relay-pill"
        >{{ status }}</span>
        <span
          v-if="info.enabled"
          class="relay-status__text"
        >«Send to inbox» on an email page sends it out.</span>
      </p>
      <EventNote
        v-if="info.configured && !info.enabled && info.reason"
        tone="warn"
        data-test="smtp-relay-reason"
      >
        {{ info.reason }}
      </EventNote>
      <TableBase
        v-if="rows.length"
        data-test="smtp-relay-rows"
      >
        <TableBaseRow
          v-for="row in rows"
          :key="row.label"
          :title="row.label"
        >
          {{ row.value }}
        </TableBaseRow>
      </TableBase>
      <SmtpRelaySetup
        v-if="!info.enabled"
        :info="info"
      />
    </template>
  </div>
</template>

<style lang="scss" scoped>
.relay-status {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}

.relay-status__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.relay-status__text {
  color: var(--text-2);
  font-size: 13px;
}

.relay-status__pill {
  padding: 1px 7px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 500;
}

.relay-status__pill--on {
  background: var(--ok-bg);
  color: var(--ok);
}

.relay-status__pill--off {
  background: var(--field);
  color: var(--text-2);
}
</style>
