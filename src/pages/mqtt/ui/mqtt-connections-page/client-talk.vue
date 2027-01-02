<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { PacketOpen, PacketRow, useMqttApi, type MqttShow } from '@/entities/mqtt'
import { useOpened } from '@/shared/lib/opened'
import { AppButton, SearchField, SectionCard, SegmentedControl, SkeletonLoader } from '@/shared/ui'
import type { useMqttTalk } from '../../lib'

// What the open client and the broker say to each other, the newest on top.
const props = defineProps<{ talk: ReturnType<typeof useMqttTalk>; clientName: string }>()

const { show, search, packets, state, error, hasMore, isLoadingMore, isNarrowed, load, loadMore } = props.talk

const SHOW: { value: MqttShow; label: string }[] = [
  { value: 'messages', label: 'Messages' },
  { value: 'all', label: 'Every packet' },
  { value: 'bad', label: 'Problems' }
]
const nothing = computed(() => {
  if (search.value.trim()) return 'Nothing matches.'
  if (show.value === 'bad') return 'No problems in this talk.'
  return show.value === 'messages' ? 'No messages yet. «Every packet» shows the rest of the talk.' : 'Nothing has been said yet.'
})

// ---- the open packet ------------------------------------------------------------
const openId = ref('')
const opened = useOpened(openId, useMqttApi().packet)
const toggle = (id: number) => (openId.value = openId.value === String(id) ? '' : String(id))
watch(() => props.clientName, () => (openId.value = ''))
</script>

<template>
  <SectionCard
    title="Talk with the broker"
    flush
    class="client-talk"
  >
    <div class="client-talk__tools">
      <SegmentedControl
        v-model="show"
        :options="SHOW"
        label="Show"
        test-prefix="mqtt-show-"
      />
      <div class="client-talk__search">
        <SearchField
          v-model="search"
          label="Search in the talk"
          placeholder="Topic or text"
          title="Looks at the topics and the first 200 characters of the contents"
        />
      </div>
    </div>
    <SkeletonLoader
      v-if="state === 'loading' && !packets.length"
      variant="card"
      :rows="4"
      aria-label="Loading the talk"
    />
    <p
      v-else-if="state === 'error'"
      class="client-talk__none client-talk__none--error"
      role="alert"
    >
      Could not load the talk. {{ error }}
      <AppButton @click="load">
        Try again
      </AppButton>
    </p>
    <p
      v-else-if="!packets.length"
      class="client-talk__none"
      role="status"
    >
      {{ nothing }}
    </p>
    <template v-else>
      <ul
        class="client-talk__rows"
        aria-label="Packets, the newest first"
        :aria-busy="state === 'loading'"
      >
        <PacketRow
          v-for="packet in packets"
          :key="packet.id"
          :packet="packet"
          :open="openId === String(packet.id)"
          @toggle="toggle(packet.id)"
        >
          <PacketOpen
            :packet="packet"
            :detail="opened.detail.value"
            :error="opened.error.value"
            :is-deleted="opened.isDeleted.value"
            @retry="opened.load"
          />
        </PacketRow>
      </ul>
      <div
        v-if="hasMore || error"
        class="client-talk__more"
      >
        <AppButton
          v-if="hasMore"
          :busy="isLoadingMore"
          data-test="mqtt-older"
          @click="loadMore"
        >
          {{ isLoadingMore ? 'Loading…' : isNarrowed ? 'Look further back' : 'Show older' }}
        </AppButton>
        <span
          v-if="error"
          class="client-talk__error"
          role="alert"
        >{{ error }}</span>
      </div>
    </template>
  </SectionCard>
</template>

<style lang="scss" scoped>
.client-talk__tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  padding: 8px 14px;
}

.client-talk__search {
  width: 240px;

  @media (max-width: 767px) {
    width: 100%;
  }
}

.client-talk__rows {
  border-top: 1px solid var(--edge);
}

.client-talk__none {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  padding: 12px 14px;
  border-top: 1px solid var(--edge);
  color: var(--text-2);
}

.client-talk__more {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  padding: 10px 14px;
  border-top: 1px solid var(--edge);
}

.client-talk__none--error,
.client-talk__error {
  color: var(--err);
}
</style>
