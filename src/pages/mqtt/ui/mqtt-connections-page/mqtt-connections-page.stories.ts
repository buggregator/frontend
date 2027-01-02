import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mqttBrokerDown, mqttNoBroker } from '@/entities/mqtt/mocks'
import { withMqttServer } from '../stories'
import MqttConnectionsPage from './mqtt-connections-page.vue'

export default {
  title: 'Screens/Mqtt/MqttConnectionsPage',
  component: MqttConnectionsPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof MqttConnectionsPage>

type Story = StoryObj<typeof MqttConnectionsPage>
export const Refused: Story = { decorators: [withMqttServer()] }
export const SignInRefused: Story = { decorators: [withMqttServer({ query: { client: '4' } })] }
export const Loop: Story = { decorators: [withMqttServer({ query: { client: '2' } })] }
export const BrokerDown: Story = { decorators: [withMqttServer({ status: mqttBrokerDown, query: { client: '3' } })] }
export const NoBroker: Story = { decorators: [withMqttServer({ status: mqttNoBroker, clients: [] })] }
export const Failed: Story = { decorators: [withMqttServer({ failed: true })] }
