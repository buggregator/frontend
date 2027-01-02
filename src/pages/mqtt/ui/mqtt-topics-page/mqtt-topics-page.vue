<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import { computed, ref, useTemplateRef, watch } from 'vue'
import { PageFrame, useSetupValues } from '@/widgets/ui'
import { useMqttApi, useMqttLive } from '@/entities/mqtt'
import { countOf } from '@/shared/lib/formats/count-text'
import { useOpened, usePicked, useShown } from '@/shared/lib/opened'
import { usePaneTitle } from '@/shared/lib/shell'
import { useEventsStore } from '@/shared/stores'
import { RouteName } from '@/shared/types'
import { AppButton, SearchField, SkeletonLoader } from '@/shared/ui'
import { ListPanes, OpenedState } from '@/shared/ui/list-panes'
import { useMqttStatus, useMqttTopics } from '../../lib'
import BrokerNote from '../broker-note.vue'
import MqttState from '../mqtt-state.vue'
import MqttTabs from '../mqtt-tabs.vue'
import TopicOpen from './topic-open.vue'
import TopicTree from './topic-tree.vue'

// What is said, topic by topic (#15109, design #14591): on the left the tree, on
// the right the open topic.
usePaneTitle('MQTT topics | Buggregator')

const store = useEventsStore()
const { activeProjectKey, isPaused } = storeToRefs(store)
const broker = useMqttStatus()
const { status } = broker
const list = useMqttTopics(activeProjectKey)
const { state, topics, search, shownQ } = list
const setup = useSetupValues()
const address = computed(() => `${setup.values.value.host}:${status.value?.address.port ?? 1883}`)

// ---- the open topic -------------------------------------------------------------
const { pickedId, linkTo, pick, close } = usePicked('topic')
// Until the person picks: the one something came to last when the page was opened.
const firstId = ref('')
const { isWide, shownId } = useShown(pickedId, () => firstId.value)
const latest = () =>
  topics.value.reduce<(typeof topics.value)[number] | null>((a, b) => (a && a.last.at >= b.last.at ? a : b), null)
watch(topics, (now) => {
  if (!firstId.value && now.length) firstId.value = String(latest()!.id)
})
watch(activeProjectKey, () => (firstId.value = ''))
const open = useOpened(shownId, useMqttApi().topic, { isSame: ({ topic }, id) => String(topic.id) === id })

// A clearing gives a topic another id: it is found again by its name.
let name = ''
watch(open.detail, (now) => (name = now?.topic.name ?? name))
watch(shownId, () => (name = topics.value.find(({ id }) => String(id) === shownId.value)?.name ?? ''))
watch([topics, open.isDeleted], () => {
  if (!open.isDeleted.value || !name) return
  const again = topics.value.find((topic) => topic.name === name && String(topic.id) !== shownId.value)
  if (again && pickedId.value) pick(String(again.id))
  else if (!pickedId.value) firstId.value = String((again ?? latest())?.id ?? '')
})

// ---- live -----------------------------------------------------------------------
const opened = useTemplateRef<InstanceType<typeof TopicOpen>>('opened')
const tree = useTemplateRef<InstanceType<typeof TopicTree>>('tree')
const refreshOpen = () => {
  open.refresh()
  opened.value?.refresh()
}
useMqttLive({
  topics: (came) => {
    list.put(came)
    if (came.some(({ id }) => String(id) === shownId.value)) refreshOpen()
  },
  status: broker.put,
  changed: () => {
    broker.read()
    list.refresh()
    refreshOpen()
  },
  project: () => activeProjectKey.value
})

// ---- what the page shows ----------------------------------------------------------
const isSearching = computed(() => !!shownQ.value || !!search.value.trim())
// Why there is no list.
const why = computed(() => {
  if (state.value === 'error' || state.value === 'unsupported') return state.value
  return state.value === 'ready' && !topics.value.length && !isSearching.value ? 'empty' : null
})
const retry = () => {
  broker.read()
  list.load()
}
</script>

<template>
  <PageFrame title="MQTT">
    <template #tabs>
      <MqttTabs :current="RouteName.MqttTopics" />
    </template>
    <template
      v-if="!why && !isPaused"
      #controls
    >
      <AppButton
        icon="pause"
        title="The screen stands still, messages are still kept"
        aria-label="Pause"
        data-test="mqtt-pause"
        @click="store.pause()"
      >
        <span class="header-word">Pause</span>
      </AppButton>
    </template>

    <div class="rules-page">
      <MqttState
        v-if="why"
        :state="why"
        what="topic"
        :error="list.error.value"
        :status="status"
        :address="address"
        @retry="retry"
      />
      <template v-else>
        <BrokerNote
          :status="status"
          class="mqtt-topics__banner"
        >
          What was caught before stays here.
        </BrokerNote>
        <ListPanes
          row="data-topic"
          :picked-id="pickedId"
          :shown-id="shownId"
          :is-wide="isWide"
          :is-loading="state === 'loading'"
          own-scroll
          list-label="MQTT topics"
          open-label="The open topic"
          back-label="All topics"
          @close="close"
          @unseen="tree?.focusTopic($event)"
        >
          <template #list>
            <div class="mqtt-topics__tools">
              <SearchField
                v-model="search"
                label="Find a topic or a value"
                placeholder="Find a topic or a value"
                title="Looks at the names and the last values. Older messages are searched in their topic"
              />
            </div>
            <SkeletonLoader
              v-if="state === 'loading'"
              variant="card"
              :rows="8"
              aria-label="Loading the topics"
            />
            <template v-else>
              <p
                class="mqtt-topics__count"
                role="status"
              >
                {{ topics.length ? `${countOf(topics.length, 'topic')}${shownQ ? ' found' : ''}` : 'No topic matches.' }}
              </p>
              <TopicTree
                v-if="topics.length"
                ref="tree"
                :topics="topics"
                :q="shownQ"
                :project="activeProjectKey"
                :shown-id="shownId"
                :link-to="linkTo"
              />
            </template>
          </template>

          <template #open>
            <TopicOpen
              v-if="open.detail.value"
              ref="opened"
              :detail="open.detail.value"
              :most="status?.max_messages ?? 1000"
            />
            <OpenedState
              v-else
              what="topic"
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

.mqtt-topics__banner:not(:empty) {
  flex: none;

  :deep(.event-note) {
    margin: 12px 16px 0;
  }
}

.mqtt-topics__tools {
  display: flex;
  flex: none;
  padding: 10px 14px 4px;
}

.mqtt-topics__count {
  flex: none;
  padding: 4px 14px 6px;
  color: var(--text-3);
  font-size: 12.5px;
}
</style>
