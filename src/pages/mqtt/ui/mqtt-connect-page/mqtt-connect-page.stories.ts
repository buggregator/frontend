import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mqttNoBroker } from '@/entities/mqtt/mocks'
import { withMqttServer } from '../stories'
import MqttConnectPage from './mqtt-connect-page.vue'

export default {
  title: 'Screens/Mqtt/MqttConnectPage',
  component: MqttConnectPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof MqttConnectPage>

type Story = StoryObj<typeof MqttConnectPage>
export const Default: Story = { decorators: [withMqttServer()] }
export const NoBroker: Story = { decorators: [withMqttServer({ status: mqttNoBroker })] }
