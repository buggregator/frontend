import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { mqttDetailMock } from '../../mocks'
import ClientDetail from './client-detail.vue'

export default {
  title: 'Entities/Mqtt/ClientDetail',
  component: ClientDetail
} as Meta<typeof ClientDetail>

type Story = StoryObj<typeof ClientDetail>
export const Refusals: Story = { args: { detail: mqttDetailMock(1)! } }
export const LinkLost: Story = { args: { detail: mqttDetailMock(3)! } }
export const OldVersion: Story = { args: { detail: mqttDetailMock(5)! } }
