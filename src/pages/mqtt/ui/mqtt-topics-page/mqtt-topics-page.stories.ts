import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mqttNoBroker } from '@/entities/mqtt/mocks'
import { withMqttServer } from '../stories'
import MqttTopicsPage from './mqtt-topics-page.vue'

export default {
  title: 'Screens/Mqtt/MqttTopicsPage',
  component: MqttTopicsPage,
  parameters: { layout: 'fullscreen' }
} as Meta<typeof MqttTopicsPage>

type Story = StoryObj<typeof MqttTopicsPage>
export const Numbers: Story = { decorators: [withMqttServer({ query: { topic: '1' } })] }
export const Words: Story = { decorators: [withMqttServer({ query: { topic: '3' } })] }
export const Bytes: Story = { decorators: [withMqttServer({ query: { topic: '2' } })] }
export const Will: Story = { decorators: [withMqttServer({ query: { topic: '7' } })] }
export const NothingYet: Story = { decorators: [withMqttServer({ status: mqttNoBroker, topics: [] })] }
export const Failed: Story = { decorators: [withMqttServer({ failed: true })] }
