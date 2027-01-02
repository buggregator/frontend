import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { normalizeMqttEvent } from '../../lib'
import { mqttEventMock, mqttLostEventMock, mqttRefusedEventMock, mqttSignInEventMock } from '../../mocks'
import MqttPage from './mqtt-page.vue'

export default {
  title: 'Entities/MqttEvent/MqttPage',
  component: MqttPage
} as Meta<typeof MqttPage>

type Story = StoryObj<typeof MqttPage>

export const Connected: Story = { args: { event: normalizeMqttEvent(mqttEventMock) } }
export const Refused: Story = { args: { event: normalizeMqttEvent(mqttRefusedEventMock) } }
export const NotLetIn: Story = { args: { event: normalizeMqttEvent(mqttSignInEventMock) } }
export const LinkLost: Story = { args: { event: normalizeMqttEvent(mqttLostEventMock) } }
