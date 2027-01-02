import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { normalizeMqttEvent } from '../../lib'
import { mqttEventMock, mqttLostEventMock, mqttRefusedEventMock, mqttSignInEventMock } from '../../mocks'
import PreviewCard from './preview-card.vue'

export default {
  title: 'Entities/MqttEvent/PreviewCard',
  component: PreviewCard
} as Meta<typeof PreviewCard>

type Story = StoryObj<typeof PreviewCard>

export const Connected: Story = { args: { event: normalizeMqttEvent(mqttEventMock) } }
export const Refused: Story = { args: { event: normalizeMqttEvent(mqttRefusedEventMock) } }
export const NotLetIn: Story = { args: { event: normalizeMqttEvent(mqttSignInEventMock) } }
export const LinkLost: Story = { args: { event: normalizeMqttEvent(mqttLostEventMock) } }
