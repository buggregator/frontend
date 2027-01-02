<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { PageFrame, useSetupValues } from '@/widgets/ui'
import { ClientDetail, ClientRow, useMqttApi, useMqttLive } from '@/entities/mqtt'
import { countOf } from '@/shared/lib/formats/count-text'
import { usePicked, useShown } from '@/shared/lib/opened'
import { usePaneTitle } from '@/shared/lib/shell'
import { showToast } from '@/shared/lib/use-keyboard-nav'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, EventNote, SkeletonLoader } from '@/shared/ui'
import { ListPanes, OpenedState } from '@/shared/ui/list-panes'
import { useMqttClient, useMqttClients, useMqttStatus, useMqttTalk } from '../../lib'
import BrokerNote from '../broker-note.vue'
import MqttState from '../mqtt-state.vue'
import MqttTabs from '../mqtt-tabs.vue'
import ClientTalk from './client-talk.vue'

// Who talks to the broker through Buggregator (#15103, design #14591): on the
// left the clients, on the right the open one with its talk.
usePaneTitle('MQTT | Buggregator')

const { activeProjectKey } = storeToRefs(useEventsStore())
const broker = useMqttStatus()
const { status } = broker
const list = useMqttClients(activeProjectKey)
const { state, clients } = list
const setup = useSetupValues()
const address = computed(() => `${setup.values.value.host}:${status.value?.address.port ?? 1883}`)

// ---- the open client ------------------------------------------------------------
const { pickedId, linkTo, pick, close } = usePicked('client')
// Until the person picks: the one that was first when the page was opened.
const firstId = ref('')
const { isWide, shownId } = useShown(pickedId, () => firstId.value)
const open = useMqttClient(shownId, (id, before) => {
  if (pickedId.value === before) pick(id)
  else if (firstId.value === before) firstId.value = id
})
watch(clients, (now) => {
  now.forEach(open.remember)
  // The one that is gone may come back under another id: `open` looks for it.
  if (!firstId.value || open.isDeleted.value) firstId.value = now.length ? String(now[0].id) : ''
})
watch(open.isDeleted, (isDeleted) => {
  if (isDeleted && !pickedId.value) firstId.value = clients.value.length ? String(clients.value[0].id) : ''
})
watch(activeProjectKey, () => (firstId.value = ''))
const talk = useMqttTalk(computed(() => open.detail.value?.client.id ?? null))

// ---- live -----------------------------------------------------------------------
useMqttLive({
  clients: (came) => {
    list.put(came)
    if (open.put(came)) talk.refresh()
  },
  status: broker.put,
  changed: () => {
    broker.read()
    list.refresh()
    open.refresh()
    talk.refresh()
  },
  project: () => activeProjectKey.value
})

// ---- what the page shows ----------------------------------------------------------
// Who loops may be between two connections.
const connected = computed(() => clients.value.filter((c) => c.state === 'online').length)
// Why there is no list.
const why = computed(() => {
  if (state.value === 'error' || state.value === 'unsupported') return state.value
  return state.value === 'ready' && !clients.value.length ? 'empty' : null
})
const retry = () => {
  broker.read()
  list.load()
}

const api = useMqttApi()
const clear = async () => {
  const where = activeProjectKey.value ? 'this project' : 'every project'
  if (!window.confirm(`Delete all MQTT clients and messages in ${where}? Apps stay connected. This cannot be undone.`)) return
  try {
    await api.clear(activeProjectKey.value)
    await list.refresh()
    open.refresh()
    talk.refresh()
  } catch (e) {
    showToast(`Could not delete the messages. ${e instanceof Error ? e.message : ''}`)
  }
}
</script>

<template>
  <PageFrame title="MQTT">
    <template #tabs>
      <MqttTabs :current="RouteName.MqttConnections" />
    </template>
    <template
      v-if="state === 'ready' && clients.length"
      #controls
    >
      <AppButton
        icon="trash-bin"
        variant="danger"
        title="Delete all MQTT clients and messages"
        aria-label="Delete all MQTT clients and messages"
        data-test="mqtt-clear"
        @click="clear"
      >
        <span class="header-word">Clear</span>
      </AppButton>
    </template>

    <div class="rules-page">
      <MqttState
        v-if="why"
        :state="why"
        :error="list.error.value"
        :status="status"
        :address="address"
        @retry="retry"
      />
      <template v-else>
        <BrokerNote
          :status="status"
          class="mqtt-conns__banner"
        >
          What was caught before stays here.
        </BrokerNote>
        <ListPanes
          row="data-client"
          :picked-id="pickedId"
          :shown-id="shownId"
          :is-wide="isWide"
          :is-loading="state === 'loading'"
          list-label="MQTT clients"
          open-label="The open client"
          back-label="All connections"
          @close="close"
        >
          <template #list>
            <SkeletonLoader
              v-if="state === 'loading'"
              variant="card"
              :rows="6"
              aria-label="Loading MQTT clients"
            />
            <template v-else>
              <header class="rules-page__ph">
                <h2>{{ list.hasMore.value ? `${clients.length}+ clients` : countOf(clients.length, 'client') }}</h2>
                <span class="rules-page__muted">{{ connected }} connected now</span>
              </header>
              <div class="rules-page__scroll">
                <EventNote
                  v-if="status?.dropped"
                  tone="warn"
                  class="mqtt-conns__note"
                >
                  {{ countOf(status.dropped, 'packet') }} came too fast and were not written down. They were all passed on.
                </EventNote>
                <ClientRow
                  v-for="client in clients"
                  :key="client.id"
                  :client="client"
                  :to="linkTo(String(client.id))"
                  :selected="String(client.id) === shownId"
                />
                <AppButton
                  v-if="list.hasMore.value"
                  class="mqtt-conns__more"
                  :busy="list.isLoadingMore.value"
                  @click="list.loadMore"
                >
                  {{ list.isLoadingMore.value ? 'Loading…' : 'Show more clients' }}
                </AppButton>
                <p
                  v-if="list.error.value"
                  class="mqtt-conns__error"
                  role="alert"
                >
                  {{ list.error.value }}
                </p>
              </div>
            </template>
          </template>

          <template #open>
            <template v-if="open.detail.value">
              <ClientDetail :detail="open.detail.value" />
              <ClientTalk
                :talk="talk"
                :client-name="open.detail.value.client.name"
              />
            </template>
            <OpenedState
              v-else
              what="client"
              :state="state === 'loading' ? 'loading' : open.state.value"
              :is-deleted="open.isDeleted.value"
              :error="open.error.value"
              @retry="open.load"
            />
          </template>
        </ListPanes>
      </template>
    </div>
  </PageFrame>
</template>

<style lang="scss" scoped>
@use 'src/shared/ui/rule-kit/rule-page' as *;

.mqtt-conns__banner:not(:empty) {
  flex: none;

  :deep(.event-note) {
    margin: 12px 16px 0;
  }
}

.mqtt-conns__note {
  margin: 0 14px 10px;
}

.mqtt-conns__more {
  margin: 10px 14px;
}

.mqtt-conns__error {
  padding: 8px 14px;
  color: var(--err);
  font-size: 12.5px;
}
</style>
