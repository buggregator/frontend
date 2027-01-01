<script lang="ts" setup>
import { computed } from 'vue'
import { RouteName } from '@/shared/types'
import { AppButton, CodeSnippet, KeyValues } from '@/shared/ui'
import { bytesFacts, contentText, packetRows } from '../../lib/packet-facts'
import type { MqttPacket, MqttPacketDetail } from '../../types'

// What is inside a packet: its parts, its content, its bytes. The answer of the
// broker may come after it was opened: that is in `packet`.
type Props = {
  packet: MqttPacket
  detail: MqttPacketDetail | null
  error: string
  isDeleted: boolean
}
const props = defineProps<Props>()
const emit = defineEmits<{ retry: [] }>()

const rows = computed(() => packetRows(props.packet, props.detail))
const content = computed(() => contentText(props.detail?.payload ?? null))
const bytes = computed(() => props.detail?.bytes && bytesFacts(props.detail.bytes))
</script>

<template>
  <div class="packet-open">
    <KeyValues
      :rows="rows"
      class="packet-open__facts"
    />
    <div class="packet-open__inside">
      <AppButton
        v-if="packet.topic_id"
        :to="{ name: RouteName.MqttTopics, query: { topic: String(packet.topic_id) } }"
        class="packet-open__topic"
        data-test="mqtt-open-topic"
      >
        Open the topic
      </AppButton>
      <p
        v-if="error"
        class="packet-open__error"
        role="alert"
      >
        {{ isDeleted ? 'It made room for newer ones.' : `Could not load the packet. ${error}` }}
        <AppButton
          v-if="!isDeleted"
          @click="emit('retry')"
        >
          Try again
        </AppButton>
      </p>
      <p
        v-else-if="!detail"
        class="packet-open__dim"
        role="status"
      >
        Loading…
      </p>
      <template v-else>
        <CodeSnippet
          v-if="content.text"
          :code="content.text"
          :language="content.language"
          title="Content"
          max-height="20rem"
          wrap
        />
        <p
          v-if="detail.payload?.truncated"
          class="packet-open__dim"
        >
          Only the beginning is kept. The other side got all of it.
        </p>
        <p
          v-if="!detail.payload"
          class="packet-open__dim"
        >
          It has no content of its own.
        </p>
        <p
          v-else-if="!content.text"
          class="packet-open__dim"
        >
          {{ detail.payload.size ? 'The content is no text: see the bytes.' : 'The content is empty.' }}
        </p>
      </template>
    </div>
    <div
      v-if="bytes"
      class="packet-open__inside packet-open__bytes"
    >
      <CodeSnippet
        :code="bytes.dump"
        title="Bytes"
        max-height="14rem"
        data-test="mqtt-bytes"
      />
      <p
        v-if="bytes.note"
        class="packet-open__dim"
      >
        {{ bytes.note }}
      </p>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.packet-open {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 12px;
  align-items: start;

  // The packet is the container.
  @container (max-width: 700px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.packet-open__facts {
  border: 1px solid var(--edge);
  border-radius: 6px;
}

.packet-open__inside {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.packet-open__topic {
  align-self: flex-start;
}

.packet-open__bytes {
  grid-column: 1 / -1;
}

.packet-open__dim,
.packet-open__error {
  color: var(--text-3);
  font-size: 12.5px;
}

.packet-open__error {
  color: var(--err);
}
</style>
