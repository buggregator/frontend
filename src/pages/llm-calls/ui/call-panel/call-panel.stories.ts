import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { action } from 'storybook/actions'
import { buildRun } from '@/entities/genai'
import { genaiCallMock, genaiCallsMock } from '@/entities/genai/mocks'
import CallPanel from './call-panel.vue'

const run = buildRun(
  genaiCallsMock.filter((c) => c.trace_id === genaiCallMock.trace_id),
  []
)

export default {
  title: 'Screens/LlmCalls/CallPanel',
  component: CallPanel,
  parameters: { layout: 'fullscreen' },
  argTypes: { onClose: action('Close'), onStep: action('Step'), onOpen: action('Open') },
  args: {
    call: genaiCallMock,
    number: 5,
    detail: genaiCallMock,
    run,
    state: 'ready',
    error: '',
    tab: 'request',
    hasPrevious: true,
    hasNext: true
  }
} as Meta<typeof CallPanel>

export const Default: StoryObj<typeof CallPanel> = {}

export const Tools: StoryObj<typeof CallPanel> = { args: { tab: 'tools' } }

export const Messages: StoryObj<typeof CallPanel> = { args: { tab: 'conversation' } }

export const Single: StoryObj<typeof CallPanel> = { args: { single: true, number: 1 } }

export const Run: StoryObj<typeof CallPanel> = { args: { tab: 'run' } }

export const Loading: StoryObj<typeof CallPanel> = { args: { detail: null, run: null, state: 'loading' } }

export const Failed: StoryObj<typeof CallPanel> = { args: { detail: null, run: null, state: 'error', error: 'The server answered 404' } }
