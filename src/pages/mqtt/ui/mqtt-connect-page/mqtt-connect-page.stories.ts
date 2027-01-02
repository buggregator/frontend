import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mqttBuiltInMock, mqttOffMock, mqttPortTakenMock } from '@/entities/mqtt/mocks'
import { withMqttServer } from '../stories'
import MqttConnectPage from './mqtt-connect-page.vue'

export default {
  title: 'Screens/Mqtt/MqttConnectPage',
  component: MqttConnectPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof MqttConnectPage>

type Story = StoryObj<typeof MqttConnectPage>
export const BuiltIn: Story = { decorators: [withMqttServer({ status: mqttBuiltInMock })] }
export const WithLogin: Story = { decorators: [withMqttServer({ status: { ...mqttBuiltInMock, password: true } })] }
export const InFront: Story = { decorators: [withMqttServer()] }
export const PortTaken: Story = { decorators: [withMqttServer({ status: mqttPortTakenMock })] }
export const PortOff: Story = { decorators: [withMqttServer({ status: mqttOffMock })] }
