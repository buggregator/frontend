<script lang="ts" setup>
import { computed, useId } from 'vue'
import { formatDate } from '@/shared/lib/formats'
import { IconSvg } from '@/shared/ui'
import { PlainTag } from '@/shared/ui/plain-tag'
import { ackWord, contentLine, packetLine, packetName } from '../../lib/packet-words'
import type { MqttPacket } from '../../types'

// One line of the talk; what is inside opens under it.
const props = defineProps<{ packet: MqttPacket; open?: boolean }>()
const emit = defineEmits<{ toggle: [] }>()

const bodyId = useId()
const way = computed(() => (props.packet.dir === 'up' ? 'App to broker' : 'Broker to app'))
const isMessage = computed(() => props.packet.type === 'PUBLISH' && !props.packet.note?.error)
const outcome = computed(() => ackWord(props.packet))
</script>

<template>
  <li
    class="packet"
    :class="{ 'packet--bad': packet.bad }"
  >
    <button
      type="button"
      class="packet__row"
      :aria-expanded="open"
      :aria-controls="open ? bodyId : undefined"
      :data-packet="packet.id"
      @click="emit('toggle')"
    >
      <time
        :datetime="packet.at"
        :title="formatDate(packet.at, 'DD.MM.YYYY HH:mm:ss.SSS')"
      >{{ formatDate(packet.at, 'HH:mm:ss') }}</time>
      <span
        class="packet__dir"
        :title="way"
      >
        <IconSvg
          :name="packet.dir === 'up' ? 'arrow-right' : 'arrow-left'"
          size="xs"
        />
        <span class="sr-only">{{ way }}</span>
      </span>
      <span class="packet__what">
        <template v-if="isMessage">
          <b class="packet__topic">{{ packet.topic }}</b>
          <span class="packet__start">{{ contentLine(packet) }}</span>
        </template>
        <template v-else>
          <b>{{ packetName(packet) }}</b>
          <span class="packet__says">{{ packet.topic }} {{ packetLine(packet) }}</span>
        </template>
      </span>
      <span class="packet__res">
        <PlainTag v-if="packet.retain">retained</PlainTag>
        <PlainTag v-if="packet.again">sent again</PlainTag>
        <span
          v-if="outcome"
          :class="`packet__ack--${outcome.tone}`"
        >{{ outcome.text }}</span>
      </span>
    </button>
    <div
      v-if="open"
      :id="bodyId"
      class="packet__open"
    >
      <slot />
    </div>
  </li>
</template>

<style lang="scss" scoped>
.packet {
  container-type: inline-size;
}

.packet + .packet {
  border-top: 1px solid var(--edge);
}

.packet--bad {
  box-shadow: inset 3px 0 var(--err);
}

.packet__row {
  display: grid;
  grid-template-columns: 62px 18px minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
  width: 100%;
  min-height: 32px;
  padding: 4px 14px;
  text-align: left;

  &:hover {
    background: color-mix(in srgb, var(--field) 35%, var(--card));
  }

  &:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  time {
    @apply font-mono;

    color: var(--text-3);
    font-size: 12px;
  }

  @media (max-width: 767px) {
    min-height: 48px;
    padding: 7px 12px;
  }
}

.packet__dir {
  display: grid;
  color: var(--text-3);
}

.packet__what {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  b {
    margin-right: 6px;
    font-weight: 600;
  }
}

.packet__topic,
.packet__start {
  @apply font-mono;

  font-size: 12.5px;
  font-variant-ligatures: none;
}

.packet__start,
.packet__says,
.packet__ack--dim {
  color: var(--text-3);
}

.packet__says {
  font-size: 12.5px;
}

.packet__res {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 12.5px;
  white-space: nowrap;
}

.packet__ack--ok {
  color: var(--ok);
}

.packet__ack--warn {
  color: var(--warn);
}

.packet__ack--err {
  color: var(--err);
}

.packet__open {
  padding: 4px 14px 12px;
}

// No room beside the topic: what came of it goes under.
@container (max-width: 560px) {
  .packet__row {
    grid-template-columns: 62px 18px minmax(0, 1fr);
  }

  .packet__res {
    grid-column: 3;
    flex-wrap: wrap;
    white-space: normal;

    &:empty {
      display: none;
    }
  }
}
</style>
