import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mqttPacketMock, mqttTalkMock } from '../../mocks'
import PacketOpen from './packet-open.vue'
import PacketRow from './packet-row.vue'

export default {
  title: 'Entities/Mqtt/PacketRow',
  component: PacketRow
} as Meta<typeof PacketRow>

export const Talk: StoryObj<typeof PacketRow> = {
  render: () => ({
    components: { PacketOpen, PacketRow },
    setup: () => ({ packets: mqttTalkMock, detail: mqttPacketMock(60) }),
    template: `
      <ul>
        <PacketRow v-for="packet in packets" :key="packet.id" :packet="packet" :open="packet.id === 60">
          <PacketOpen :packet="packet" :detail="detail" error="" :is-deleted="false" />
        </PacketRow>
      </ul>
    `
  })
}
